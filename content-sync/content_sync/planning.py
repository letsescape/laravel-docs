from .common import digest, fingerprint
from .records import FIELDS, selected_records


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
    state = reader.json(f"content/state/{target.id}.json", {}).get("locales", {})
    translations = {locale: {row["id"]: row for row in reader.json(f"src/generated/{locale}/{target.kind}.json", [])}
                    for locale in ("ko", "ja")}
    published = set().union(*translations.values())
    known = published.union(*state.values())
    prior = {row["id"]: row for row in previous if row["id"] in known}
    selected = selected_records(target.kind, snapshot.records, now)
    for row in selected:
        identifier = row["id"]
        if identifier not in prior:
            result["added"].append(identifier)
            continue
        if fingerprint(row) != fingerprint(prior[identifier]):
            result["changed"].append(identifier)
        else:
            result["unchanged"] += 1
        for locale, rows in translations.items():
            saved = state.get(locale, {}).get(identifier, {})
            output = rows.get(identifier, {})
            if any(not output.get(field) for field in FIELDS[target.kind]):
                result["missing"].append(f"{locale}/{identifier}")
            elif any(field in saved and fingerprint(output[field]) != saved[field].get("output")
                     for field in FIELDS[target.kind]):
                result["manual"].append(f"{locale}/{identifier}")
    result["deleted"] = sorted(published - {row["id"] for row in selected})
    return result
