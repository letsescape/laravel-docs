from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import traceback
from datetime import datetime, timezone
from pathlib import Path

from .collections import build_collection, source_warnings
from .common import SyncError, digest, fingerprint, git_environment, json_bytes, read_json, write_bytes
from .provider import ApiAdapter, CliAdapter, ProviderConfig, Translator
from .planning import changes
from .publication import Reader, apply_candidates, candidate, load_snapshot, pipeline_hash, save_snapshot, validate_report
from .records import build_records, expire_published_events
from .sources import HttpSource, Snapshot, collect
from .targets import load_targets, select_targets


def local_snapshot(target, version, root: Path) -> Snapshot:
    directory = root / target.legacy_source(version)
    files = {}
    if not directory.is_dir():
        raise SyncError("missing_local_source", "기존 원문 디렉터리가 없습니다.")
    for file in sorted(directory.rglob("*")):
        if file.is_symlink():
            raise SyncError("source_symlink", "기존 원문에 심볼릭 링크가 있습니다.")
        if file.is_file():
            files[file.relative_to(directory).as_posix()] = file.read_bytes()
    return Snapshot(target.id, version, fingerprint({name: digest(data) for name, data in files.items()}),
                    files, [], {"local_import": True, "complete": True})


def snapshot_hash(snapshot) -> str:
    return fingerprint({"files": {name: digest(data) for name, data in snapshot.files.items()}, "records": snapshot.records})


def emit_source_warnings(unit: dict) -> None:
    for warning in unit.get("warnings", []):
        message = (f"{unit['target']}/{unit['version']}/{warning['file']}:{warning['line']} "
                   f"[{warning['code']}] {warning['message']} — 원문 그대로 유지합니다.")
        if os.environ.get("GITHUB_ACTIONS") == "true":
            message = message.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print(f"::warning title=원문 오류::{message}", flush=True)
        else:
            print(f"WARNING: {message}", file=sys.stderr)


def run_units(selections, *, root: Path, cache: Path, translator, mode: str = "run", document=None,
              source_loader=None, now=None, max_unit_calls: int | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    report = {"schema": 1, "started_at": now.isoformat(), "mode": mode,
              "units": [], "candidates": [], "api_calls": 0, "cli_calls": 0}
    http = HttpSource(cache / "http", deadline=translator.deadline)
    completed_versions = {}
    if mode not in {"plan", "sync"}:
        selections = sorted(selections, key=lambda selection: selection[1] in {"master", "main"})
    try:
        for target, version in selections:
            key = target.key(version)
            unit = {"target": target.id, "version": version, "status": "failed"}
            report["units"].append(unit)
            reader = Reader(root)
            start_calls = translator.calls
            translator.context = {"target": target.id, "version": version}
            original_limit = translator.max_calls
            if max_unit_calls is not None:
                unit_limit = start_calls + max_unit_calls
                translator.max_calls = unit_limit if original_limit is None else min(original_limit, unit_limit)
            try:
                pending = cache / "snapshots" / f"{fingerprint(key)}.json"
                snapshot = load_snapshot(pending) if mode in {"run", "translate"} else None
                state_path = f"content/state/{target.id}/{version}.json" if version else f"content/state/{target.id}.json"
                published_hash = reader.json(state_path, {}).get("snapshot_hash")
                if mode == "translate" and snapshot is None:
                    raise SyncError("missing_snapshot", "저장된 원문이 없습니다. 같은 대상·캐시로 sync를 먼저 실행하세요.")
                if snapshot:
                    if snapshot.target != target.id or snapshot.version != version or not snapshot.evidence.get("complete"):
                        raise SyncError("snapshot_mismatch", "스냅샷 대상·완전성이 올바르지 않습니다.")
                    applied = published_hash == snapshot_hash(snapshot)
                    same_base = ("base_snapshot_hash" in snapshot.evidence
                                 and snapshot.evidence["base_snapshot_hash"] == published_hash)
                    if mode == "run" and (applied or not same_base):
                        snapshot = None
                    elif mode == "translate" and not (applied or same_base):
                        raise SyncError("stale_snapshot", "원문 저장 이후 공개 상태가 바뀌었거나 기준 정보가 없습니다. sync를 다시 실행하세요.")
                if snapshot:
                    unit["resume"] = True
                elif source_loader:
                    snapshot = source_loader(target, version)
                elif mode == "migrate":
                    if target.kind != "documents":
                        raise SyncError("invalid_selection", "이관은 문서 대상을 선택하세요.")
                    snapshot = local_snapshot(target, version, root)
                else:
                    try:
                        snapshot = collect(target, version, http, cache / "git")
                    except SyncError:
                        if target.kind == "events" and mode == "run":
                            try:
                                expired = candidate(reader, target, version, expire_published_events(target, reader, now))
                                if expired["files"]:
                                    report["candidates"].append(expired)
                                    unit["expiration_only"] = True
                            except (SyncError, OSError, ValueError, KeyError, TypeError) as expiration_error:
                                unit["expiration_error"] = str(expiration_error)
                        raise
                if snapshot.target != target.id or snapshot.version != version or not snapshot.evidence.get("complete"):
                    raise SyncError("snapshot_mismatch", "스냅샷 대상·완전성이 올바르지 않습니다.")
                if mode in {"run", "sync"}:
                    if not unit.get("resume"):
                        snapshot.evidence = {**snapshot.evidence, "base_snapshot_hash": published_hash}
                    save_snapshot(pending, snapshot)
                unit["revision"] = snapshot.revision
                if target.kind == "documents":
                    unit["warnings"] = source_warnings(snapshot.files, target.framework, version)
                unit["plan"] = changes(snapshot, target, reader, now)
                if mode in {"plan", "sync"}:
                    unit.update(status="synced" if mode == "sync" else "planned",
                                files=len(snapshot.files), records=len(snapshot.records))
                    continue
                if target.kind == "documents":
                    files, details = build_collection(snapshot, target, reader, translator, document=document, migrate=mode == "migrate",
                                                      completed_versions=completed_versions.get(target.id, ()))
                    unit.update(details)
                else:
                    files = build_records(snapshot, target, reader, translator, now)
                state = json.loads(files[state_path])
                state["snapshot_hash"] = snapshot_hash(snapshot)
                files[state_path] = json_bytes(state)
                prepared = candidate(reader, target, version, files)
                if target.kind == "documents":
                    completed_versions.setdefault(target.id, []).append(version)
                    if target.versions_path() in prepared["files"]:
                        for earlier in report["candidates"]:
                            if earlier["target"] == target.id:
                                earlier["files"].pop(target.versions_path(), None)
                unit.update(status="ready" if prepared["files"] else "unchanged", changed_files=len(prepared["files"]))
                if prepared["files"]:
                    report["candidates"].append(prepared)
            except SyncError as exc:
                unit.update(status="incomplete" if exc.code in {"budget_exhausted", "deadline"} else "failed",
                            code=exc.code, message=str(exc))
            except (OSError, ValueError, KeyError, TypeError, AttributeError, IndexError) as exc:
                unit.update(code="internal_error", message=f"{key}: {type(exc).__name__}: {exc}")
                traceback.print_exc()
            finally:
                emit_source_warnings(unit)
                unit["calls"] = translator.calls - start_calls
                translator.max_calls = original_limit
        report["api_calls"] = sum(a["provider"] != "cli" for a in translator.attempts)
        for unit in report["units"]:
            if unit["status"] == "ready":
                unit["changed_files"] = sum(len(entry["files"]) for entry in report["candidates"]
                                            if (entry["target"], entry["version"]) == (unit["target"], unit["version"]))
        report["cli_calls"] = sum(a["provider"] == "cli" for a in translator.attempts)
        report["attempts"] = translator.attempts
        report["reused_chunks"] = translator.reused
        report["reserved_tokens"] = translator.reserved_tokens
        report["budget_tokens"] = translator.tokens
        report["exit_code"] = int(any(u["status"] in {"failed", "incomplete"} for u in report["units"]))
        return report
    finally:
        http.close()


def parser():
    cli = argparse.ArgumentParser(description="문서·RSS·사이트 데이터의 수집, 번역, 후보 검증")
    cli.add_argument("command", choices=["plan", "sync", "translate", "run", "migrate", "apply"])
    cli.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    cli.add_argument("--targets", type=Path, default=Path(__file__).resolve().parents[1] / "targets.toml")
    cli.add_argument("--target")
    cli.add_argument("--group", choices=["docs", "home"])
    cli.add_argument("--version")
    cli.add_argument("--document")
    cli.add_argument("--cache", type=Path)
    cli.add_argument("--report", type=Path)
    cli.add_argument("--model", help="OpenAI/Codex 모델을 OPENAI_MODEL 대신 지정")
    cli.add_argument("--allow-api", action="store_true")
    cli.add_argument("--cli-auth-dir", type=Path, default=Path.home() / ".codex")
    cli.add_argument("--max-calls", type=int, help="전체 호출 한도 (0이면 캐시만 사용)")
    cli.add_argument("--max-unit-calls", type=int, help="대상·버전별 호출 한도")
    cli.add_argument("--max-tokens", type=int,
                     help="실행 전체의 토큰 한도 (사용량을 확인할 수 없는 요청은 예약량으로 계산)")
    cli.add_argument("--seconds", type=int, help="실행 시간 한도(초)")
    cli.add_argument("--input-report", type=Path)
    cli.add_argument("--checkout", type=Path)
    cli.add_argument("--revalidate-base", action="store_true", help="입력·파이프라인이 같으면 새 기준에 적용하고 사이트를 다시 검증")
    return cli


def main(argv=None) -> int:
    args = parser().parse_args(argv)
    api = None
    try:
        targets = load_targets(args.targets)
        if args.command == "apply":
            if not args.input_report or not args.checkout or args.checkout.resolve() == args.root.resolve():
                raise SyncError("isolated_checkout", "--input-report와 원본과 다른 --checkout을 지정하세요.")
            env = git_environment()
            status = subprocess.run(["git", "-C", str(args.checkout), "status", "--porcelain"],
                                    env=env, check=True, text=True, capture_output=True)
            if status.stdout:
                raise SyncError("dirty_checkout", "깨끗한 격리 checkout에서만 후보를 적용할 수 있습니다.")
            report = read_json(args.input_report)
            validate_report(report)
            if report.get('pipeline_hash') != pipeline_hash(args.checkout):
                raise SyncError('pipeline_changed', '후보 생성 후 동기화 코드·정책이 변경됐습니다. 후보를 다시 생성하세요.')
            if report.get("base_commit"):
                current = subprocess.run(["git", "-C", str(args.checkout), "rev-parse", "HEAD"],
                                         env=env, check=True, text=True, capture_output=True).stdout.strip()
                if current != report["base_commit"] and not args.revalidate_base:
                    raise SyncError("base_changed", "후보 기준 commit과 checkout이 다릅니다.")
            paths = [path for entry in report["candidates"] for path, value in entry["files"].items()
                     if value["data"] is not None]
            if paths:
                ignored = subprocess.run(["git", "-C", str(args.checkout), "check-ignore", "--stdin", "-z"],
                                         env=env, input="\0".join(paths) + "\0", text=True, capture_output=True)
                if ignored.returncode != 1:
                    raise SyncError("ignored_candidate", "후보 경로의 Git 추적 제외 여부를 확인하세요: " + ignored.stdout.replace("\0", ", "))
            changed = apply_candidates(args.checkout, report["candidates"], targets)
            print(json.dumps({"changed": changed, "next": "사이트 검증 후 명시적으로 commit·push"}, ensure_ascii=False))
            return 0
        selections = select_targets(targets, target=args.target, group=args.group, version=args.version, document=args.document)
        if ((args.max_calls is not None and args.max_calls < 0)
                or any(limit is not None and limit <= 0 for limit in (args.max_unit_calls, args.max_tokens, args.seconds))):
            raise SyncError("invalid_budget", "호출·토큰·시간 한도를 확인하세요.")
        translating = args.command in {"run", "translate"}
        environment = os.environ.get("CONTENT_SYNC_ENV") or "local"
        if environment not in {"local", "production"}:
            raise SyncError("environment_config", "CONTENT_SYNC_ENV는 local 또는 production으로 지정하세요.")
        if translating and environment == "production" and not args.allow_api:
            raise SyncError("api_disabled", "API 실행은 --allow-api를 명시해야 합니다.")
        model_keys = {"cli": "OPENAI_MODEL", "openai": "OPENAI_MODEL",
                      "claude": "ANTHROPIC_MODEL", "openrouter": "OPENROUTER_MODEL"}
        names = ["cli"] if environment == "local" else ["openai", "claude", "openrouter"]
        if not translating:
            names = names[:1]
        providers = []
        for index, name in enumerate(names):
            if translating and name != "cli":
                key_name = ApiAdapter.ENDPOINTS[name][1]
                if not os.environ.get(key_name, "").strip():
                    continue
            model = ((args.model if index == 0 else None) or os.environ.get(model_keys[name], "")).strip()
            if translating and not model:
                raise SyncError("missing_model", f"{model_keys[name]}에 번역 모델을 지정하세요.")
            providers.append(ProviderConfig(name, model if translating else "unused",
                                            reasoning="low" if name == "openrouter" else "medium"))
        if not providers:
            raise SyncError("missing_credentials", "사용할 API 키를 하나 이상 지정하세요: OPENAI_API_KEY, ANTHROPIC_API_KEY, OPENROUTER_API_KEY")
        api = ApiAdapter(allow_api=args.allow_api)
        headless = CliAdapter(args.cli_auth_dir)
        def adapter(config, prompt, timeout):
            if not translating:
                raise SyncError("provider_forbidden", "계획·원문 동기화·이관에서는 번역을 호출할 수 없습니다.")
            return (headless if config.name == "cli" else api)(config, prompt, timeout)
        cache = args.cache or args.root / ".cache/content-sync"
        translator = Translator(providers[0], backups=tuple(providers[1:]), cache=cache / "translations", adapter=adapter,
                                max_calls=args.max_calls, max_tokens=args.max_tokens, seconds=args.seconds)
        base = subprocess.run(["git", "-C", str(args.root), "rev-parse", "HEAD"],
                              env=git_environment(), text=True, capture_output=True)
        report = run_units(selections, root=args.root, cache=cache, translator=translator, mode=args.command,
                           document=args.document, max_unit_calls=args.max_unit_calls)
        report["base_commit"] = base.stdout.strip() if base.returncode == 0 else None
        report["pipeline_hash"] = pipeline_hash(args.root)
        report_path = args.report or cache / "report.json"
        write_bytes(report_path, json_bytes(report))
        print(json.dumps({"report": str(report_path), "units": report["units"], "api_calls": report["api_calls"],
                          "cli_calls": report["cli_calls"], "exit_code": report["exit_code"]}, ensure_ascii=False, indent=2))
        return report["exit_code"]
    except (SyncError, OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as exc:
        print(json.dumps({"code": getattr(exc, "code", "configuration_error"), "message": str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 2
    finally:
        if api:
            api.close()
