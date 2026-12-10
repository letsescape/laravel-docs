from __future__ import annotations

import posixpath
import re
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

from .common import SyncError, digest, fingerprint, json_bytes
from .documents import ANCHOR, POLICY, HtmlShape, map_existing, normalized, render, tokens


def sidebar(source: str, framework: str, version: str, documents: set[str], *, latest_stable: str | None = None) -> dict:
    items, current, occurrences = [], None, {}
    for number, line in enumerate(source.splitlines(), 1):
        if not line.strip():
            continue
        category = re.fullmatch(r"-\s+##\s+(.+)", line)
        if category:
            label = category[1].strip()
            current = {"type": "category", "label": label, "key": f"category:{label}", "collapsed": True, "items": []}
            items.append(current)
            continue
        link = re.fullmatch(r"(\s*)-\s+\[([^]]+)\]\(([^)]+)\)\s*", line)
        if not link:
            raise SyncError("sidebar_format", f"원문 목차의 형식을 읽을 수 없습니다: {number}행")
        indentation, label, href = link.groups()
        raw_href = href
        href = href.replace("{{version}}", version)
        if (framework == "php" and version == "master" and not indentation
                and label == "API Documentation" and latest_stable
                and re.fullmatch(r"https://api\.laravel\.com/docs/(?:master|\d+\.x)/?", href)):
            href = f"https://api.laravel.com/docs/{latest_stable}"
        if re.fullmatch(r"https://api\.laravel\.com/docs/(?:master|\d+\.x)/?", href):
            href = href.rstrip("/") + "/"
        parsed = urlsplit(href)
        if not parsed.scheme and not parsed.netloc and not parsed.fragment:
            doc = href.removeprefix(f"/docs/{version}/") if framework == "php" else href.removesuffix(".md")
            doc = doc.removeprefix("./")
            if doc + ".md" in documents:
                key = f"doc:{doc}"
                item = {"type": "doc", "id": doc, "label": label}
            else:
                key = f"link:{digest(raw_href)}"
                item = {"type": "link", "label": label, "href": href}
        else:
            if parsed.scheme not in {"https", "http", ""}:
                raise SyncError("sidebar_link", "허용하지 않는 목차 링크입니다.")
            key = f"link:{digest(raw_href)}"
            item = {"type": "link", "label": label, "href": href}
        occurrences[key] = occurrences.get(key, 0) + 1
        item["key"] = key if occurrences[key] == 1 else f"{key}:{occurrences[key]}"
        if indentation:
            if current is None:
                raise SyncError("sidebar_format", "목차 항목의 카테고리가 없습니다.")
            current["items"].append(item)
        else:
            items.append(item)
            current = None
    if not items:
        raise SyncError("sidebar_empty", "원문 목차가 비어 있습니다.")
    return {"tutorialSidebar": items}


def declared_anchors(document: str) -> set[str] | None:
    parsed = tokens(document)
    shape = HtmlShape()
    for token in parsed:
        if token.type == "html_block":
            shape.feed(token.content)
        for child in token.children or []:
            if child.type == "html_inline":
                shape.feed(child.content)
    anchors = set()
    for part in shape.parts:
        if part[0] == "open":
            attrs = dict(part[2])
            anchors.update(value for key, value in attrs.items() if value and (key == "id" or key == "name" and part[1] == "a"))
    lines = document.splitlines()
    for index, token in enumerate(parsed):
        if token.type != "heading_open" or token.tag == "h1":
            continue
        explicit = re.search(r"(?:\{#([^}]+)\}|<!--\s*#([^\s]+)\s*-->)\s*$", parsed[index + 1].content)
        if explicit:
            anchors.add(explicit[1] or explicit[2])
        else:
            before = "\n".join(lines[:token.map[0]]).rstrip().split("\n")[-1]
            if not ANCHOR.fullmatch(before):
                # 자동 생성 heading ID는 사이트 렌더러가 결정하므로 여기서 추정하지 않는다.
                return None
    return anchors


def source_warnings(files: dict[str, bytes], framework: str, version: str) -> list[dict]:
    warnings = []
    anchors = {}
    for name, raw in files.items():
        if not name.endswith(".md"):
            continue
        try:
            document = raw.decode()
        except UnicodeError:
            raise SyncError("source_encoding", f"UTF-8 문서가 아닙니다: {name}") from None
        for token in tokens(document):
            for child in token.children or []:
                if child.type not in {"image", "link_open"}:
                    continue
                value = child.attrGet("src" if child.type == "image" else "href")
                try:
                    url = urlsplit(value)
                except ValueError:
                    warnings.append({"code": "source_url", "file": name, "line": token.map[0] + 1,
                                     "message": f"원문의 URL 형식이 올바르지 않습니다: {value}"})
                    continue
                if url.scheme or url.netloc:
                    continue
                path = unquote(url.path).replace("{{version}}", version)
                if not path:
                    path = name
                elif framework == "php" and path.startswith(f"/docs/{version}/"):
                    path = path.removeprefix(f"/docs/{version}/")
                elif path.startswith("/"):
                    continue
                else:
                    path = posixpath.join(str(PurePosixPath(name).parent), path)
                path = posixpath.normpath(path)
                if child.type == "link_open" and not PurePosixPath(path).suffix:
                    path += ".md"
                if path.startswith("../") or (child.type == "image" or path.endswith(".md")) and path not in files:
                    warnings.append({"code": "source_reference", "file": name, "line": token.map[0] + 1,
                                     "message": f"원문의 문서집 내부 참조가 없습니다: {value}"})
                elif child.type == "link_open" and url.fragment and path.endswith(".md") and path in files:
                    if path not in anchors:
                        anchors[path] = declared_anchors(files[path].decode())
                    if anchors[path] is not None and unquote(url.fragment) not in anchors[path]:
                        warnings.append({"code": "source_anchor", "file": name, "line": token.map[0] + 1,
                                         "message": f"원문 대상 문서에 앵커가 없습니다: {value}"})
    return warnings


def build_collection(snapshot, target, reader, translator, *, document: str | None = None,
                     migrate: bool = False, completed_versions=()) -> tuple[dict[str, bytes | None], dict]:
    version = snapshot.version
    state_path = f"content/state/{target.id}/{version}.json"
    previous_state = reader.json(state_path, {})
    state = {"policy": 1, "files": {}, "revision": previous_state.get("revision", snapshot.revision)}
    output, counts = {}, {"reused": 0, "translated": 0, "needs_mapping": [], "missing": []}
    selected = snapshot.files
    previous_names = set(previous_state['files']) if 'files' in previous_state else reader.files(target.legacy_source(version))
    for name in previous_names - set(selected):
        for locale, metadata in previous_state.get('files', {}).get(name, {}).get('locales', {}).items():
            prior = reader.bytes(target.locale_path(version, name, locale))
            if prior is not None and metadata.get('output_hash') != digest(prior):
                raise SyncError('manual_conflict', f'삭제된 원문의 번역에 수동 교정이 있습니다: {locale}/{name}')
    names = {name for name in selected if name.endswith(".md") and name not in {"documentation.md", "license.md"}}
    if document and document not in names:
        raise SyncError("unknown_document", f"원문 문서가 없습니다: {document}")
    if document:
        for name in names - {document}:
            old = reader.bytes(target.source_path(version, name))
            if old is None:
                old = reader.bytes(f"{target.legacy_source(version)}/{name}")
            if old != selected[name] or any(reader.bytes(target.locale_path(version, name, locale)) is None for locale in ("ko", "ja")):
                raise SyncError("selection_incomplete", f"단일 문서 밖에 원문 변경·누락이 있습니다: {name}")
    snapshot_hash = fingerprint({name: digest(data) for name, data in selected.items()})
    if previous_state.get("source_hash") != snapshot_hash:
        state["revision"] = snapshot.revision
    state["source_hash"] = snapshot_hash
    for name, raw in sorted(selected.items()):
        source_path = target.source_path(version, name)
        previous_raw = reader.bytes(source_path)
        if previous_raw is None:
            previous_raw = reader.bytes(f"{target.legacy_source(version)}/{name}")
        output[source_path] = raw
        if name == "documentation.md":
            continue
        entry = {"source_hash": digest(raw), "locales": {}}
        for locale in ("ko", "ja"):
            path = target.locale_path(version, name, locale)
            prior = reader.bytes(path)
            old_state = previous_state.get("files", {}).get(name, {}).get("locales", {}).get(locale)
            if not name.endswith(".md") or name == "license.md":
                if (prior is not None and previous_raw != raw and old_state
                        and old_state.get("output_hash") != digest(prior) and not migrate):
                    raise SyncError("manual_conflict", f"원문과 수동 교정이 함께 변경됐습니다: {locale}/{name}")
                result = prior if prior is not None and (migrate or previous_raw == raw) else raw
                metadata = {"output_hash": digest(result)}
            elif prior is not None and previous_raw == raw:
                result = prior
                if old_state and old_state.get("policy") == POLICY and old_state.get("output_hash") == digest(prior):
                    metadata = old_state
                else:
                    try:
                        metadata = map_existing(raw.decode(), prior.decode(), version=version)
                        if old_state and old_state.get("units"):
                            same_output = old_state.get("output_hash") == digest(prior)
                            for old, new in zip(old_state["units"], metadata["units"], strict=True):
                                new["id"] = old["id"]
                                if same_output:
                                    new["reusable"] = old.get("reusable", True)
                    except SyncError as exc:
                        if exc.code != "needs_mapping":
                            raise
                        metadata = {"source_hash": digest(normalized(raw.decode(), version)),
                                    "output_hash": digest(prior), "mapping": "needs_mapping", "units": []}
                if metadata.get("mapping") == "needs_mapping":
                    counts["needs_mapping"].append(f"{locale}/{name}")
                counts["reused"] += 1
            elif migrate:
                counts["missing"].append(f"{locale}/{name}")
                continue
            elif document and name != document:
                raise SyncError("selection_incomplete", f"단일 문서 밖에 원문 변경·누락이 있습니다: {name}")
            else:
                if old_state and old_state.get("mapping") == "needs_mapping":
                    raise SyncError("needs_mapping", f"증분 번역 전에 기존 대응 확인이 필요합니다: {locale}/{name}")
                result_text, metadata = render(raw.decode(), version=version, locale=locale,
                    framework=target.framework, document=name, translator=translator,
                    previous_source=previous_raw.decode() if previous_raw is not None else None,
                    previous_output=prior.decode() if prior is not None else None, state=old_state)
                result = result_text.encode()
                counts["translated"] += 1
            output[path] = result
            entry["locales"][locale] = metadata
        state["files"][name] = entry
    if counts["missing"]:
        raise SyncError("migration_incomplete", f"기존 번역 {len(counts['missing'])}개가 없습니다.")
    if {name: item["source_hash"] for name, item in state["files"].items()} != {
        name: item["source_hash"] for name, item in previous_state.get("files", {}).items()
    }:
        state["revision"] = snapshot.revision
    for name in previous_names:
        if name not in selected:
            if document:
                raise SyncError("selection_incomplete", "단일 문서 범위 밖의 삭제가 있습니다.")
            output[target.source_path(version, name)] = None
            for locale in ("ko", "ja"):
                output[target.locale_path(version, name, locale)] = None
    versions_path = target.versions_path()
    published_versions = reader.json(versions_path, [])
    versions = [v for v in target.versions if v in set(published_versions) | set(completed_versions) | {version}]
    latest_stable = next((v for v in versions if re.fullmatch(r"\d+\.x", v)), None)
    generated_sidebar = sidebar(selected["documentation.md"].decode(), target.framework, version, names,
                                latest_stable=latest_stable)
    sidebar_path = target.sidebar_path(version)
    existing_sidebar = reader.json(sidebar_path)
    output[sidebar_path] = reader.bytes(sidebar_path) if existing_sidebar == generated_sidebar else json_bytes(generated_sidebar)
    if versions != published_versions:
        output[versions_path] = json_bytes(versions)
    output[state_path] = json_bytes(state)
    return output, counts
