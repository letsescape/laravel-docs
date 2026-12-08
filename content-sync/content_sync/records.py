from __future__ import annotations

from datetime import datetime, timezone
from collections import Counter
import re

from .common import SyncError, fingerprint, json_bytes
from .provider import translated_fields
from .documents import number_context, protect, restore


FIELDS = {"articles": ("title",), "events": ("title", "format"), "jobs": ("title", "team")}
REGIONS = {
    "ko": {"US": "미국", "EMEA": "유럽·중동·아프리카", "APAC": "아시아·태평양"},
    "ja": {"US": "米国", "EMEA": "ヨーロッパ・中東・アフリカ", "APAC": "アジア・太平洋"},
}


def protected_values(value: str) -> Counter:
    masked, values = protect(value)
    prose = re.sub(r"⟦P\d+⟧", " ", masked)
    return Counter(values) + Counter(re.findall(r"\b\d+(?:[.,]\d+)*\b", prose, re.ASCII))


def selected_records(kind: str, records: list[dict], now: datetime) -> list[dict]:
    now = now.astimezone(timezone.utc)
    if kind == "articles":
        return sorted((row for row in records if datetime.fromisoformat(row["publishedAt"]) <= now),
                      key=lambda row: (row["publishedAt"], row["id"]), reverse=True)[:3]
    if kind == "events":
        return sorted((row for row in records if row["endDate"] >= now.date().isoformat()),
                      key=lambda row: (row["date"], row["id"]))[:3]
    return sorted(records, key=lambda row: row["id"])


def expire_published_events(target, reader, now: datetime) -> dict[str, bytes]:
    previous = reader.json(f"content/sources/records/{target.id}.json", [])
    today = now.astimezone(timezone.utc).date()
    expired = {row["id"] for row in previous
               if row.get("endDate") and datetime.fromisoformat(row["endDate"]).date() < today}
    files = {}
    for locale in ("ko", "ja"):
        path = f"src/generated/{locale}/events.json"
        rows = reader.json(path, [])
        remaining = [row for row in rows if row["id"] not in expired]
        if len(remaining) != len(rows):
            files[path] = json_bytes(remaining)
    return files


def build_records(snapshot, target, reader, translator, now: datetime) -> dict[str, bytes]:
    source_path = f"content/sources/records/{target.id}.json"
    state_path = f"content/state/{target.id}.json"
    previous = reader.json(source_path, [])
    state = reader.json(state_path, {})
    previous_by_id = {row["id"]: row for row in previous}
    selected = selected_records(target.kind, snapshot.records, now)
    files = {}
    fields = FIELDS[target.kind]
    for locale in ("ko", "ja"):
        path = f"src/generated/{locale}/{target.kind}.json"
        old_rows = {row["id"]: row for row in reader.json(path, [])}
        old_state = state.get("locales", {}).get(locale, {})
        new_rows, new_state = [], {}
        for row in selected:
            identifier = row["id"]
            previous_source = previous_by_id.get(identifier, {})
            prior = old_rows.get(identifier, {})
            output = dict(row)
            per_field = {}
            pending, markers = {}, {}
            for field in fields:
                source = row[field]
                existing = prior.get(field)
                saved = old_state.get(identifier, {}).get(field, {})
                if existing is not None and not isinstance(existing, str):
                    raise SyncError("invalid_translation", "기존 번역 필드가 문자열이 아닙니다.")
                if existing and previous_source.get(field) == source:
                    if fingerprint(existing) != saved.get("output") and protected_values(source) != protected_values(existing):
                        raise SyncError('manual_conflict', f'수동 교정의 숫자·코드·링크가 원문과 다릅니다: {target.id}/{identifier}/{field}')
                    value = existing
                elif existing and saved and fingerprint(existing) != saved.get("output"):
                    raise SyncError("manual_conflict", f"원문과 수동 교정이 함께 변경됐습니다: {target.id}/{identifier}/{field}")
                elif re.fullmatch(r"[A-Z0-9 /+.-]+", source) or (field == "format" and source == "Laracon"):
                    value = source
                else:
                    pending[field], markers[field] = protect(source)
                    continue
                output[field] = value
            if pending:
                payload = {"target": target.id, "id": identifier, "locale": locale,
                           "fields": pending, "numbers": number_context(markers),
                           "output": "JSON object with the same fields"}
                translated = translator.translate(payload, lambda text: translated_fields(text, pending, locale))
                for field, value in translated.items():
                    output[field] = restore(value, markers[field])
            for field in fields:
                per_field[field] = {"source": fingerprint(row[field]), "output": fingerprint(output[field])}
            if target.kind == "jobs":
                output["region"] = REGIONS[locale].get(row.get("region"), row.get("region"))
            # URL로 일치한 기사에만 기존 편집 highlight를 유지한다.
            if target.kind == "articles" and prior.get("url") == row["url"] and prior.get("highlight"):
                output["highlight"] = prior["highlight"]
            new_rows.append(output)
            new_state[identifier] = per_field
        files[path] = json_bytes(new_rows)
        state.setdefault("locales", {})[locale] = new_state
    files[source_path] = json_bytes(snapshot.records)
    # 무관한 upstream revision·조회 시각은 저장소 diff를 만들지 않는다.
    source_hash = fingerprint(snapshot.records)
    if state.get("source_hash") != source_hash:
        state.update(source_hash=source_hash, revision=snapshot.revision)
    state["policy"] = 1
    files[state_path] = json_bytes(state)
    return files
