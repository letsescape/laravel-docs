from .common import digest, fingerprint
from .records import selected_records


def changes(snapshot, target, reader, now) -> dict:
    result = {"added": [], "changed": [], "deleted": [], "missing": [], "manual": [], "unchanged": 0}
    if target.kind == "documents":
        version = snapshot.version
        state = reader.json(f"content/state/{target.id}/{version}.json", {})
        for name, data in snapshot.files.items():
            old = reader.bytes(target.source_path(version, name))
            if old is None:
                old = reader.bytes(f"{target.legacy_source(version)}/{name}")
            if old is None:
                result["added"].append(name)
            elif old != data:
                result["changed"].append(name)
            else:
                result["unchanged"] += 1
            if name == "documentation.md":
                continue
            for locale in ("ko", "ja"):
                output = reader.bytes(target.locale_path(version, name, locale))
                saved = state.get("files", {}).get(name, {}).get("locales", {}).get(locale, {})
                if output is None:
                    result["missing"].append(f"{locale}/{name}")
                elif saved.get("output_hash") and saved["output_hash"] != digest(output):
                    result["manual"].append(f"{locale}/{name}")
        previous_names = set(state['files']) if 'files' in state else reader.files(target.legacy_source(version))
        result["deleted"] = sorted(previous_names - set(snapshot.files))
        return result
    previous = reader.json(f"content/sources/records/{target.id}.json", [])
    published = {row["id"] for locale in ("ko", "ja")
                 for row in reader.json(f"src/generated/{locale}/{target.kind}.json", [])}
    prior = {row["id"]: row for row in previous if row["id"] in published}
    selected = selected_records(target.kind, snapshot.records, now)
    for row in selected:
        if row["id"] not in prior:
            result["added"].append(row["id"])
        elif fingerprint(row) != fingerprint(prior[row["id"]]):
            result["changed"].append(row["id"])
        else:
            result["unchanged"] += 1
    result["deleted"] = sorted(published - {row["id"] for row in selected})
    return result
