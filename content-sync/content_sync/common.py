from __future__ import annotations

import hashlib
import json
import os
import subprocess
import tempfile
from pathlib import Path, PurePosixPath
from typing import Any


class SyncError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


def git_environment() -> dict[str, str]:
    # 훅에서 상속한 저장소 경로와 인덱스가 git -C의 대상을 덮어쓰지 않게 한다.
    try:
        local = subprocess.run(["git", "rev-parse", "--local-env-vars"], check=True,
                               capture_output=True, text=True, timeout=10).stdout.splitlines()
    except (OSError, subprocess.SubprocessError) as exc:
        raise SyncError("source_git", "Git 저장소 환경 변수를 확인할 수 없습니다.") from exc
    return {key: value for key, value in os.environ.items() if key not in local}


def digest(value: bytes | str) -> str:
    return hashlib.sha256(value.encode() if isinstance(value, str) else value).hexdigest()


def json_bytes(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode()


def fingerprint(value: Any) -> str:
    return digest(json_bytes(value))


def relative_path(value: str) -> str:
    path = PurePosixPath(value)
    if (
        not value or "\\" in value or "\0" in value or path.is_absolute()
        or any(part in {"", ".", ".."} for part in value.split("/"))
        or path.parts[0] == ".git"
    ):
        raise SyncError("invalid_path", "저장소 상대 경로가 올바르지 않습니다.")
    return str(path)


def safe_path(root: Path, relative: str) -> Path:
    path = root / relative_path(relative)
    current = root
    for part in path.relative_to(root).parts:
        current /= part
        if current.is_symlink():
            raise SyncError("symlink", f"심볼릭 링크 경로를 사용할 수 없습니다: {relative}")
    return path


def write_bytes(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(temporary, path.stat().st_mode & 0o777 if path.exists() else 0o644)
        os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_bytes())
    except (ValueError, UnicodeError) as exc:
        raise SyncError("invalid_json", f"JSON을 읽을 수 없습니다: {path.name}") from exc


def file_hash(path: Path) -> str | None:
    return digest(path.read_bytes()) if path.is_file() else None
