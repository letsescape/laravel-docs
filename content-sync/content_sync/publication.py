from __future__ import annotations

import base64
import json
from pathlib import Path

from .common import SyncError, digest, file_hash, fingerprint, json_bytes, read_json, safe_path, write_bytes
from .targets import Target


def pipeline_hash(root: Path) -> str:
    paths = sorted((root / 'content-sync/content_sync').glob('*.py'))
    paths += [root / 'content-sync/prompts' / f'{locale}.md' for locale in ('ko', 'ja')]
    paths += [root / 'content-sync' / name for name in ('main.py', 'targets.toml', 'uv.lock')]
    return fingerprint({path.relative_to(root).as_posix(): file_hash(path) for path in paths})


def validate_report(report: dict) -> None:
    if (not isinstance(report, dict) or report.get('schema') != 1
            or report.get('mode') not in {'run', 'translate', 'migrate'} or report.get('exit_code') not in {0, 1}
            or not isinstance(report.get('units'), list) or not isinstance(report.get('candidates'), list)):
        raise SyncError('invalid_report', '공개 가능한 실행 보고서가 아닙니다.')
    allowed = set()
    for unit in report['units']:
        if unit.get('code') == 'internal_error':
            raise SyncError('invalid_report', '내부 오류가 있는 실행은 공개할 수 없습니다.')
        if unit.get('status') == 'ready' or (unit.get('status') in {'failed', 'incomplete'} and unit.get('expiration_only')):
            allowed.add((unit.get('target'), unit.get('version')))
    for entry in report['candidates']:
        key = entry.get('target'), entry.get('version')
        if key not in allowed:
            raise SyncError('invalid_report', '준비되지 않았거나 중복된 후보가 있습니다.')
        allowed.remove(key)


class Reader:
    def __init__(self, root: Path):
        self.root = root
        self.inputs = {}

    def bytes(self, path: str) -> bytes | None:
        file = safe_path(self.root, path)
        data = file.read_bytes() if file.is_file() else None
        current = digest(data) if data is not None else None
        if self.inputs.setdefault(path, current) != current:
            raise SyncError("base_changed", f"후보 생성 중 입력이 변경됐습니다: {path}")
        return data

    def json(self, path: str, default=None):
        data = self.bytes(path)
        if data is None:
            return default
        try:
            return json.loads(data)
        except ValueError:
            raise SyncError("invalid_state", f"상태 파일이 올바르지 않습니다: {path}") from None

    def files(self, directory: str) -> set[str]:
        root = safe_path(self.root, directory)
        names = set()
        for path in sorted(root.rglob('*')):
            if path.is_file() or path.is_symlink():
                self.bytes(path.relative_to(self.root).as_posix())
                names.add(path.relative_to(root).as_posix())
        return names


def owns(target: Target, version: str | None, path: str) -> bool:
    if target.kind == "documents":
        prefixes = [target.source_path(version, "sentinel").removesuffix("sentinel"),
                    target.locale_path(version, "sentinel", "ko").removesuffix("sentinel"),
                    target.locale_path(version, "sentinel", "ja").removesuffix("sentinel")]
        filenames = [target.sidebar_path(version), f"content/state/{target.id}/{version}.json",
                     target.versions_path()]
        return path in filenames or any(path.startswith(prefix) for prefix in prefixes)
    return path in {f"content/sources/records/{target.id}.json", f"content/state/{target.id}.json"} or (
        target.kind in {"articles", "events"}
        and path in {f"src/generated/{locale}/{target.kind}.json" for locale in ("ko", "ja")})


def candidate(reader: Reader, target: Target, version: str | None,
              files: dict[str, bytes | None]) -> dict:
    changes = {}
    for path, data in files.items():
        if not owns(target, version, path):
            raise SyncError("unowned_output", f"대상 소유 경로가 아닙니다: {path}")
        before = reader.bytes(path)
        if data == before:
            continue
        changes[path] = {"hash": digest(data) if data is not None else None,
                         "data": base64.b64encode(data).decode() if data is not None else None}
    return {"target": target.id, "version": version, "inputs": dict(reader.inputs), "files": changes}


def apply_candidates(checkout: Path, candidates: list[dict], targets: dict[str, Target]) -> list[str]:
    files = {}
    for entry in candidates:
        target = targets.get(entry.get("target"))
        if target is None or (target.kind == "documents" and entry.get("version") not in target.versions):
            raise SyncError("invalid_candidate", "후보 대상 또는 버전이 올바르지 않습니다.")
        for path, expected in entry["inputs"].items():
            if file_hash(safe_path(checkout, path)) != expected:
                raise SyncError("base_changed", f"후보 생성 후 입력이 변경됐습니다: {path}")
        for path, value in entry["files"].items():
            if not owns(target, entry["version"], path) or path in files or path not in entry["inputs"]:
                raise SyncError("invalid_candidate", "후보에 소유권 밖·중복·미검증 경로가 있습니다.")
            try:
                data = base64.b64decode(value["data"], validate=True) if value["data"] is not None else None
            except (TypeError, ValueError):
                raise SyncError("invalid_candidate", "후보 파일을 읽을 수 없습니다.") from None
            if (digest(data) if data is not None else None) != value["hash"]:
                raise SyncError("invalid_candidate", "후보 파일 해시가 일치하지 않습니다.")
            files[path] = data
    # 모든 입력·후보를 먼저 검증한다. 중단된 checkout은 게시하지 않는다.
    for path, data in files.items():
        destination = safe_path(checkout, path)
        if data is None:
            destination.unlink(missing_ok=True)
        else:
            write_bytes(destination, data)
    return sorted(files)


def save_snapshot(path: Path, snapshot) -> None:
    payload = {
        "target": snapshot.target, "version": snapshot.version, "revision": snapshot.revision,
        "records": snapshot.records, "evidence": snapshot.evidence,
        "files": {name: {"data": base64.b64encode(data).decode(), "hash": digest(data)} for name, data in snapshot.files.items()},
    }
    write_bytes(path, json_bytes({"payload": payload, "hash": digest(json_bytes(payload))}))


def load_snapshot(path: Path):
    from .sources import Snapshot
    data = read_json(path)
    if data is None:
        return None
    try:
        if digest(json_bytes(data["payload"])) != data["hash"]:
            raise ValueError()
        data = data["payload"]
        files = {}
        for name, entry in data["files"].items():
            decoded = base64.b64decode(entry["data"], validate=True)
            if digest(decoded) != entry["hash"]:
                raise ValueError()
            files[name] = decoded
        return Snapshot(data["target"], data["version"], data["revision"], files, data["records"], data["evidence"])
    except (KeyError, ValueError, TypeError):
        raise SyncError("invalid_checkpoint", "고정 스냅샷의 무결성을 확인할 수 없습니다.") from None
