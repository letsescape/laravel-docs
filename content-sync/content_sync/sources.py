from __future__ import annotations

import base64
import json
import re
import subprocess
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from defusedxml import ElementTree
from defusedxml.common import DefusedXmlException

from .common import SyncError, digest, fingerprint, json_bytes, read_json, relative_path, write_bytes
from .targets import Target


@dataclass
class Snapshot:
    target: str
    version: str | None
    revision: str
    files: dict[str, bytes]
    records: list[dict]
    evidence: dict


class HttpSource:
    def __init__(self, cache: Path, *, transport=None, max_bytes: int = 8 * 1024 * 1024, deadline=None):
        self.cache, self.max_bytes = cache, max_bytes
        self.deadline = deadline
        self.client = httpx.Client(transport=transport, follow_redirects=False, timeout=30,
                                  headers={"User-Agent": "laravel-docs-content-sync/2.0 (+https://github.com/letsescape/laravel-docs)"})

    def close(self):
        self.client.close()

    def get(self, url: str, *, accept: str = "application/json") -> tuple[bytes, dict]:
        headers = {"Accept": accept}
        cache_file = self.cache / f"{fingerprint([url, accept])}.json"
        try:
            cached = read_json(cache_file)
        except SyncError:
            cached = None
        body = None
        if cached and cached.get("url") == url and cached.get("accept") == accept:
            try:
                decoded = base64.b64decode(cached["body"], validate=True)
                if len(decoded) <= self.max_bytes and digest(decoded) == cached["hash"]:
                    body = decoded
                    if cached.get("etag"):
                        headers["If-None-Match"] = cached["etag"]
                    if cached.get("modified"):
                        headers["If-Modified-Since"] = cached["modified"]
            except (ValueError, KeyError, TypeError):
                pass
        try:
            remaining = self.deadline - time.monotonic() if self.deadline is not None else 30
            if remaining <= 0:
                raise SyncError("deadline", "원본 수집 전에 실행 기한에 도달했습니다.")
            with self.client.stream("GET", url, headers=headers, timeout=min(30, remaining)) as response:
                if response.status_code == 304:
                    if body is None:
                        raise SyncError("orphan_304", "본문이 없는 304 응답입니다.")
                    return body, cached.get("headers", {})
                if response.status_code != 200:
                    raise SyncError("source_http", f"원본 수집 HTTP {response.status_code}")
                chunks, size = [], 0
                for chunk in response.iter_bytes():
                    if self.deadline is not None and time.monotonic() >= self.deadline:
                        raise SyncError("deadline", "원본 수집 기한에 도달했습니다.")
                    size += len(chunk)
                    if size > self.max_bytes:
                        raise SyncError("source_limit", "원본 응답 크기 상한을 초과했습니다.")
                    chunks.append(chunk)
                body = b"".join(chunks)
                metadata = {key: response.headers[key] for key in ("link", "content-type") if key in response.headers}
                write_bytes(cache_file, json_bytes({
                    "url": url, "accept": accept, "body": base64.b64encode(body).decode(), "hash": digest(body),
                    "etag": response.headers.get("etag"), "modified": response.headers.get("last-modified"),
                    "headers": metadata,
                }))
                return body, metadata
        except httpx.HTTPError:
            raise SyncError("source_connection", "원본 연결에 실패했습니다.") from None

def text(value, field: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise SyncError("source_field", f"원본 문자열 필드가 없습니다: {field}")
    return value.strip()


def public_url(value, field="url") -> str:
    value = text(value, field)
    parsed = urlsplit(value)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise SyncError("source_url", "원본 URL이 올바르지 않습니다.")
    return value


def unique(records: list[dict]) -> list[dict]:
    ids = [record["id"] for record in records]
    if len(ids) != len(set(ids)):
        raise SyncError("duplicate_id", "원본 항목 ID가 중복됐습니다.")
    if len(records) > 2000:
        raise SyncError("source_limit", "원본 항목 상한을 초과했습니다.")
    return records


def rss_records(raw: bytes) -> list[dict]:
    try:
        root = ElementTree.fromstring(raw)
        if root.tag != "rss" or root.find("channel") is None:
            raise ValueError()
        records = []
        for item in root.findall("./channel/item"):
            url = public_url(item.findtext("link"))
            date = parsedate_to_datetime(text(item.findtext("pubDate"), "pubDate"))
            if date.tzinfo is None:
                raise ValueError()
            records.append({
                "id": text(item.findtext("guid") or url, "guid"),
                "title": text(item.findtext("title"), "title"), "url": url,
                "author": text(item.findtext("author") or item.findtext("{http://purl.org/dc/elements/1.1/}creator"), "author"),
                "publishedAt": date.astimezone(timezone.utc).isoformat(),
            })
        if not records:
            raise ValueError()
        return unique(records)
    except (ValueError, TypeError, ElementTree.ParseError, DefusedXmlException) as exc:
        raise SyncError("source_rss", "RSS 구조 또는 게시 시각이 올바르지 않습니다.") from exc


class PageData(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.fragments = []
        self.count = 0

    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("data-page") == "app":
            self.active = True
            self.count += 1

    def handle_endtag(self, tag):
        if tag == "script":
            self.active = False

    def handle_data(self, data):
        if self.active:
            self.fragments.append(data)


def page_props(raw: bytes) -> dict:
    parser = PageData()
    try:
        parser.feed(raw.decode())
        props = json.loads("".join(parser.fragments))["props"]
        if parser.count != 1 or not isinstance(props, dict):
            raise ValueError()
        return props
    except (ValueError, UnicodeError, KeyError, TypeError):
        raise SyncError("source_page", "공식 페이지 데이터 구조가 바뀌었습니다.") from None


def event_date(value, field) -> str:
    value = text(value, field)
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.date().isoformat()
    except ValueError:
        raise SyncError("source_date", "행사 날짜를 읽을 수 없습니다.") from None


def collect_events(http: HttpSource, url: str) -> tuple[list[dict], dict]:
    records, seen = [], set()
    page, total, last = 1, None, None
    while url:
        if url in seen or len(seen) >= 30 or urlsplit(url).netloc != "laravel.com":
            raise SyncError("pagination", "행사 페이지 순환 또는 범위 오류입니다.")
        seen.add(url)
        raw, _ = http.get(url, accept="text/html")
        try:
            events = page_props(raw)["events"]
            meta = events["meta"]
            if (any(type(meta[key]) is not int for key in ('current_page', 'last_page', 'total'))
                    or not 1 <= meta['last_page'] <= 30 or not 0 <= meta['total'] <= 2000
                    or meta["current_page"] != page or page > meta['last_page']
                    or (total is not None and total != meta["total"])
                    or (last is not None and last != meta['last_page'])):
                raise ValueError()
            total, last = meta["total"], meta["last_page"]
            for row in events["data"]:
                start = event_date(row["start_date"], "start_date")
                end = event_date(row.get("end_date") or (row["start_date"] if row.get("is_multi_day") is False else None), "end_date")
                if end < start or type(row["id"]) is not int:
                    raise ValueError()
                venue = row.get("venue_name")
                location = venue.strip() if isinstance(venue, str) else None
                records.append({"id": str(row["id"]), "title": text(row["display_title"], "title"),
                                "date": start, "endDate": end, "location": text(location or row["event_location"], "location"),
                                "format": text(row["event_type_name"], "format"), "url": public_url(row["rsvp_url"])})
            url = events["links"]["next"]
            if url is not None:
                public_url(url)
            page += 1
        except (KeyError, TypeError, ValueError):
            raise SyncError("source_events", "행사 필드·페이지 정보가 올바르지 않습니다.") from None
    unique(records)
    if len(records) != total or len(seen) != last:
        raise SyncError("pagination", "행사 전체 목록을 수집하지 못했습니다.")
    return records, {"pages": len(seen), "total": total, "termination": "next=null; total matched"}


def job_records(raw: bytes) -> list[dict]:
    try:
        jobs = page_props(raw)["jobs"]
        if not isinstance(jobs, list):
            raise ValueError()
        records = []
        for row in jobs:
            url = public_url(row["url"])
            identifier = re.fullmatch(r"https://laravel\.workable\.com/jobs/(\d+)/?", url)
            if not identifier:
                raise ValueError()
            title = text(row["title"], "title")
            region = re.search(r"(?: - (US|EMEA|APAC)|\((US|EMEA|APAC)\))$", title)
            if region:
                title = text(title[:region.start()], "title")
            records.append({"id": identifier[1], "title": title, "team": text(row["department"], "department"),
                            "region": (region[1] or region[2]) if region else None, "url": url})
        return unique(records)
    except (KeyError, TypeError, ValueError):
        raise SyncError("source_jobs", "채용 목록 구조가 올바르지 않습니다.") from None


def collect_git(target: Target, version: str, cache: Path, deadline=None) -> Snapshot:
    deadline = min(deadline or float("inf"), time.monotonic() + 300)
    directory = cache / target.framework / version
    directory.mkdir(parents=True, exist_ok=True)
    def git(*args, input=None):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise SyncError("deadline", "Git 수집 기한에 도달했습니다.")
        try:
            return subprocess.run(["git", "-C", str(directory), *args], check=True, capture_output=True,
                                  input=input, timeout=min(180, remaining)).stdout
        except (OSError, subprocess.SubprocessError) as exc:
            detail = getattr(exc, 'stderr', None)
            detail = detail.decode(errors='replace') if isinstance(detail, bytes) else detail
            raise SyncError("source_git", f"Git 원본 수집 실패: {target.key(version)}: "
                            + ('\n'.join(detail.splitlines()[-3:]) if detail else type(exc).__name__)) from None
    if not (directory / "HEAD").is_file():
        git("init", "--bare")
    git("config", "remote.origin.url", target.repository)
    git("config", "remote.origin.promisor", "true")
    git("config", "remote.origin.partialclonefilter", "blob:none")
    git("fetch", "--depth=1", "--filter=blob:none", "origin", f"refs/heads/{version}")
    revision = git("rev-parse", "FETCH_HEAD").decode().strip()
    entries = git("ls-tree", "-r", "-z", revision).split(b"\0")
    selected = {}
    prefix = target.source_root + "/" if target.source_root else ""
    for entry in entries:
        if not entry:
            continue
        description, raw_path = entry.split(b"\t", 1)
        path = raw_path.decode()
        license_file = path.lower() in {"license.md", "license"}
        if not path.startswith(prefix) and not license_file:
            continue
        relative = "license.md" if license_file else path[len(prefix):]
        if not (relative.endswith(".md") or Path(relative).suffix.lower() in {".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"}):
            continue
        relative_path(relative)
        mode, kind, object_id = description.decode().split()
        if kind != "blob" or mode not in {"100644", "100755"}:
            raise SyncError("source_symlink", "원본에 허용하지 않는 파일이 있습니다.")
        if relative in selected:
            raise SyncError("source_duplicate", "원본 경로가 중복됐습니다.")
        selected[relative] = object_id
    missing = {line[1:] for line in git("rev-list", "--objects", "--no-object-names", "--missing=print", revision).decode().splitlines()
               if line.startswith("?")}
    needed = sorted(missing.intersection(selected.values()))
    if needed:
        git("fetch", "--no-tags", "--no-write-fetch-head", "--stdin", "origin",
            input=("\n".join(needed) + "\n").encode())
    files, size = {}, 0
    for relative, object_id in selected.items():
        data = git("cat-file", "blob", object_id)
        size += len(data)
        if len(data) > 16 * 1024 * 1024 or size > 64 * 1024 * 1024 or len(files) >= 1500:
            raise SyncError("source_limit", "문서집 크기 상한을 초과했습니다.")
        files[relative] = data
    if "documentation.md" not in files or len(files) < 2:
        raise SyncError("source_incomplete", "본문 또는 원문 목차가 없습니다.")
    return Snapshot(target.id, version, revision, files, [], {"repository": target.repository, "complete": True})


def collect(target: Target, version: str | None, http: HttpSource, cache: Path) -> Snapshot:
    if target.kind == "documents":
        return collect_git(target, version, cache, http.deadline)
    evidence = {"url": target.url, "complete": True}
    if target.kind == "articles":
        raw, _ = http.get(target.url, accept="application/rss+xml, application/xml")
        records = rss_records(raw)
    elif target.kind == "events":
        records, details = collect_events(http, target.url)
        evidence.update(details)
    else:
        raw, _ = http.get(target.url, accept="text/html")
        records = job_records(raw)
    return Snapshot(target.id, None, fingerprint(records), {}, records, evidence)
