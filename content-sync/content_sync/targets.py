from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass
from pathlib import Path

from .common import SyncError, relative_path


@dataclass(frozen=True)
class Target:
    id: str
    kind: str
    repository: str = ""
    source_root: str = ""
    versions: tuple[str, ...] = ()
    url: str = ""

    @property
    def framework(self) -> str:
        return self.id.split(".", 1)[1]

    def key(self, version: str | None = None) -> str:
        return f"{self.id}/{version}" if version else self.id

    def source_path(self, version: str, document: str) -> str:
        return f"content/sources/docs/{self.framework}/{version}/{relative_path(document)}"

    def locale_path(self, version: str, document: str, locale: str) -> str:
        if locale not in {"ko", "ja"}:
            raise SyncError("invalid_locale", "지원하지 않는 번역 언어입니다.")
        return f"content/translations/docs/{self.framework}/{version}/{locale}/{relative_path(document)}"

    def legacy_source(self, version: str) -> str:
        return f"content/sources/legacy/{self.framework}/version-{version}"

    def sidebar_path(self, version: str) -> str:
        return f"content/sidebars/{self.framework}/{version}.json"

    def versions_path(self) -> str:
        return f"content/versions/{self.framework}.json"


def load_targets(path: Path) -> dict[str, Target]:
    try:
        raw = tomllib.loads(path.read_text())
        targets = {
            name: Target(id=name, **{**values, "versions": tuple(values.get("versions", ()))})
            for name, values in raw["targets"].items()
        }
    except (ValueError, KeyError, TypeError, OSError) as exc:
        raise SyncError("invalid_targets", "대상 설정을 읽을 수 없습니다.") from exc
    for name, target in targets.items():
        if not re.fullmatch(r"(?:docs\.(?:php|rust|go)|home\.(?:articles|events|jobs))", name):
            raise SyncError("invalid_target", f"지원하지 않는 대상: {name}")
        if target.kind not in {"documents", "articles", "events", "jobs"}:
            raise SyncError("invalid_target", f"지원하지 않는 처리 종류: {target.kind}")
        if name.startswith("docs.") != (target.kind == "documents"):
            raise SyncError("invalid_target", "문서 대상의 종류가 일치하지 않습니다.")
        if target.source_root:
            relative_path(target.source_root)
        if target.kind == "documents" and (
            not target.versions or len(target.versions) != len(set(target.versions))
            or any(not re.fullmatch(r"master|main|\d+\.x", v) for v in target.versions)
        ):
            raise SyncError("invalid_versions", "문서 버전 설정이 올바르지 않습니다.")
    return targets


def select_targets(targets: dict[str, Target], *, target: str | None, group: str | None,
                   version: str | None, document: str | None) -> list[tuple[Target, str | None]]:
    if bool(target) == bool(group):
        raise SyncError("selection_required", "--target 또는 --group 하나를 지정하세요.")
    if target and target not in targets:
        raise SyncError("unknown_target", "등록되지 않은 대상입니다.")
    if group and group not in {"docs", "home"}:
        raise SyncError("unknown_group", "지원하지 않는 그룹입니다.")
    selected = [targets[target]] if target else [t for t in targets.values() if t.id.startswith(group + ".")]
    if version and any(t.kind != "documents" or version not in t.versions for t in selected):
        raise SyncError("unknown_version", "선택한 대상에서 지원하지 않는 버전입니다.")
    if document:
        relative_path(document)
        if not target or not version or not document.endswith(".md"):
            raise SyncError("invalid_document", "--document는 단일 --target·--version과 Markdown 경로가 필요합니다.")
    return [(t, v) for t in selected for v in ([version] if version else t.versions) if t.kind == "documents"] + [
        (t, None) for t in selected if t.kind != "documents"
    ]
