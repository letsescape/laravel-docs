from __future__ import annotations

import json
import re
from collections import defaultdict
from dataclasses import dataclass
from functools import lru_cache
from html.parser import HTMLParser
from html import escape, unescape
from urllib.parse import urlsplit, urlunsplit

from markdown_it import MarkdownIt

from .common import SyncError, digest, fingerprint
from .provider import PRESERVED_NAMES, Translator, translated_fields


PARSER = MarkdownIt("commonmark", {"html": True}).enable("table")
POLICY = 3
COMMENT = re.compile(r"<!--(.*?)-->", re.S)
# 첫 공백 구간을 재탐색하지 않고 빈 front matter의 기존 매칭도 유지한다.
FRONTMATTER = re.compile(r"\A---(?:(?>\s*\n).*?\n|[^\S\n]*\n\s*?\n)---\s*\n", re.S)
ANCHOR = re.compile(r'^[^\S\n]*<a\s++(?=[^>]*\b(?:name|id)=)[^>]*>\s*</a>\s*$', re.M)
ANCHOR_START = re.compile(r'^[^\S\n]*<a\s+', re.M)
LINK_LABEL = r"\[(?:\\.|[^\[\]\n]|\[[^\[\]\n]*\])*\]"
PROTECTED = re.compile(
    r"(?<!`)(`+)(?!`)(?:(?!\1)[\s\S])*?\1(?!`)|<(?:code|pre|script|style)\b[^>]*>[\s\S]*?</(?:code|pre|script|style)>|\[!(?:NOTE|WARNING|TIP|IMPORTANT|CAUTION)\]|"
    rf"!?{LINK_LABEL}\([^\n]*?\)|!?{LINK_LABEL}(?:\[[^\]\n]*\])?|<[^>\n]+>|"
    r"https?://[^\s<>]+|\b\d+(?:[.,]\d+)*\b"
)


@dataclass
class Unit:
    kind: str
    text: str
    start: int
    end: int
    context: str
    fixed: bool
    heading_span: tuple[int, int] | None = None


def normalized(source: str, version: str) -> str:
    return source.replace("{{version}}", version)


def tokens(source):
    return PARSER.parse(source)


def code_ranges(source: str) -> list[tuple[int, int]]:
    offsets = [0]
    for line in source.splitlines(keepends=True):
        offsets.append(offsets[-1] + len(line))
    return [(offsets[t.map[0]], offsets[t.map[1]]) for t in tokens(source)
            if t.type in {"fence", "code_block"} and t.map]


def without_anchors(source: str, *, mask: bool = False) -> str:
    parts, end, position = [], 0, 0
    while opening := ANCHOR_START.search(source, position):
        closing = source.find(">", opening.end())
        if closing < 0:
            break
        match = ANCHOR.match(source, opening.start())
        position = match.end() if match else closing + 1
        if not match:
            continue
        prefix = source[end:match.start()]
        content_end = len(prefix.rstrip())
        # 앵커 앞의 빈 줄을 포함하되 앞 문장의 줄바꿈은 남긴다.
        keep = prefix.find("\n", content_end) + 1
        if not content_end and (end == 0 or source[end - 1] == "\n"):
            keep = 0
        parts.append(prefix[:keep])
        if mask:
            parts.append(re.sub(r"[^\n]", " ", source[end + keep:match.end()]))
        end = match.end()
    return "".join(parts) + source[end:]


def annotation_text(value: str) -> str:
    value = re.sub(r"(?m)^(#{1,6} (?:[^\n]*?\S|[^\S\n]))\s+\{\.[^{}\n]+\}\s*$", r"\1", value.strip())
    value = re.sub(r"(<img\b[^>]*?)/?>", r"\1>", value)
    return re.sub(r"\s+", " ", value.strip())


@lru_cache(maxsize=2)
def annotation_source(source: str) -> str:
    return annotation_text(source)


def annotation_spans(translated: str, source: str) -> list[tuple[int, int]]:
    ranges = code_ranges(translated)
    canonical = annotation_source(source)
    spans = []
    for match in COMMENT.finditer(translated):
        if any(start <= match.start() < end for start, end in ranges) or match.group() in source:
            continue
        value = annotation_text(match[1])
        if value and (value in canonical or unescape(value) in canonical):
            start, end = match.span()
            line_start = translated.rfind("\n", 0, start) + 1
            line_end = translated.find("\n", end)
            line_end = len(translated) if line_end < 0 else line_end + 1
            if not translated[line_start:start].strip(" \t>") and not translated[end:line_end].strip():
                start, end = line_start, line_end
            spans.append((start, end))
    return spans


def without_annotations(translated: str, source: str) -> str:
    for start, end in reversed(annotation_spans(translated, source)):
        translated = translated[:start] + translated[end:]
    return translated


def annotated_units(translated: str, source: str) -> list[Unit]:
    spans = annotation_spans(translated, source)
    visible = translated
    for start, end in reversed(spans):
        visible = visible[:start] + visible[end:]
    def original_offset(offset):
        removed = 0
        for start, end in spans:
            if offset <= start - removed:
                break
            removed += end - start
        return offset + removed
    units = split(visible)
    for unit in units:
        unit.start, unit.end = original_offset(unit.start), original_offset(unit.end)
        unit.text = translated[unit.start:unit.end]
    if units:
        units[-1].end = len(translated)
        units[-1].text = translated[units[-1].start:]
    markers = {annotation_text(without_anchors(unit.text)) for unit in split(source)
               if unit.kind in {"paragraph", "heading"}}
    separated = []
    for unit in units:
        if unit.kind in {"fence", "code_block"}:
            separated.append(unit)
            continue
        cuts = [unit.start]
        for match in COMMENT.finditer(unit.text):
            if annotation_text(match[1]) not in markers:
                continue
            offset = unit.start + match.start()
            prefix = without_annotations(translated[cuts[-1]:offset], source)
            if without_anchors(FRONTMATTER.sub("", prefix)).strip():
                cuts.append(offset)
        for start, end in zip(cuts, cuts[1:] + [unit.end]):
            body = translated[start:end]
            parsed = split(without_annotations(body, source))
            separated.append(Unit(parsed[0].kind if parsed else unit.kind, body, start, end, unit.context, unit.fixed))
    return separated


def annotate(source: str) -> str:
    body = escape(source, quote=False) if "<!--" in source or "-->" in source else source
    return f"<!-- {body} -->\n" if "\n" not in body else f"<!--\n{body}\n-->\n"


def split(source: str, *, visible: str | None = None) -> list[Unit]:
    parse_text = source if visible is None else visible
    parse_text = FRONTMATTER.sub(lambda m: re.sub(r"[^\n]", " ", m.group()), parse_text)
    parse_text = without_anchors(parse_text, mask=True)
    parsed = tokens(parse_text)
    lines = source.splitlines(keepends=True)
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line))
    units, previous, headings = [], 0, []
    for token in parsed:
        if token.level != 0 or token.map is None or token.nesting == -1:
            continue
        begin, end = token.map
        if offsets[end] <= previous:
            continue
        kind = token.type.removesuffix("_open")
        body = "".join(lines[begin:end])
        if kind == "heading":
            depth = int(token.tag[1:])
            while headings and headings[-1][0] >= depth:
                headings.pop()
            headings.append((depth, body.strip()))
        fixed = kind in {"heading", "fence", "code_block", "html_block", "hr"}
        if kind == "html_block":
            shape = HtmlShape()
            shape.feed(body)
            fixed = not any(re.search(r'[A-Za-z]{3}', text) for text in shape.prose)
        if kind in {"bullet_list", "ordered_list"}:
            content = re.sub(r"[\s*+\-\d.]", "", body)
            fixed = bool(content) and not re.sub(r"\[[^]]+\]\(#[^)]+\)", "", content)
        heading_span = (offsets[begin] - previous, offsets[end] - previous) if kind == "heading" else None
        units.append(Unit(kind, source[previous:offsets[end]], previous, offsets[end],
                          "\n".join(body for _, body in headings), fixed, heading_span))
        previous = offsets[end]
    if not units:
        if source.strip():
            raise SyncError("markdown_parse", "문서를 구조 단위로 읽을 수 없습니다.")
        return []
    if previous < len(source):
        units[-1].text += source[previous:]
        units[-1].end = len(source)
    return units


class HtmlShape(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.parts, self.protected = [], 0
        self.prose = []

    def handle_starttag(self, tag, attrs):
        self.parts.append(["open", tag, sorted(attrs)])
        if tag in {"code", "pre", "script", "style"}:
            self.protected += 1

    def handle_endtag(self, tag):
        if tag in {"img", "br", "hr", "input", "meta", "link"}:
            return
        self.parts.append(["close", tag])
        if tag in {"code", "pre", "script", "style"}:
            self.protected -= 1

    def handle_data(self, data):
        if self.protected:
            self.parts.append(["literal", data])
        else:
            self.prose.append(data)

    def handle_comment(self, data):
        self.parts.append(["comment", data])

    def handle_entityref(self, name):
        if self.protected:
            self.parts.append(["entity", name])

    def handle_charref(self, name):
        if self.protected:
            self.parts.append(["charref", name])


def protected_inline_parts(children, *, check_emphasis: bool) -> list:
    protected = []
    for child in children:
        if child.type in {"code_inline", "html_inline"}:
            protected.append([child.type, child.content])
        elif check_emphasis and child.type in {"strong_open", "em_open"}:
            protected.append([child.type])
        elif child.type in {"link_open", "image"}:
            protected.append([child.type, child.attrs])
    return protected


def signature(source: str, *, check_emphasis: bool = True) -> list:
    signature, protected = [], []
    source = FRONTMATTER.sub("", source)
    parsed = tokens(without_anchors(source))
    for index, token in enumerate(parsed):
        kind = "code" if token.type in {"fence", "code_block"} else token.type
        if kind == "html_block":
            shape = HtmlShape()
            shape.feed(token.content)
            signature.append([kind, shape.parts])
        elif kind == "code":
            signature.append([kind, token.content.rstrip()])
        elif token.type != "inline":
            signature.append([kind, token.tag, token.nesting])
            if kind == "heading_open":
                signature.append(["heading_text", parsed[index + 1].content])
        if token.children:
            protected.extend(protected_inline_parts(token.children, check_emphasis=check_emphasis))
    return signature + sorted(protected, key=lambda value: json.dumps(value, sort_keys=True))


def migration_signature(source: str, version: str) -> list:
    source = re.sub(r"(?m)^(#{1,6} (?:[^\n]*?\S|[^\S\n]))\s+\{\.[^{}\n]+\}\s*$", r"\1", source)
    result = signature(source, check_emphasis=False)
    for part in result:
        if part[0] == "code":
            part[1] = "\n".join(line.rstrip() for line in part[1].splitlines()).strip("\n")
        if part[0] == "html_block":
            for element in part[1]:
                if element[:2] == ["open", "img"]:
                    element[2] = [attr for attr in element[2] if attr[0] != "alt"]
        if part[0] == "link_open":
            url = urlsplit(part[1]["href"])
            path = url.path.removeprefix(f"/docs/{version}/").removeprefix("./")
            if not url.scheme and not url.netloc and not path.startswith("/"):
                part[1]["href"] = urlunsplit(("", "", path.removesuffix(".md"), url.query, url.fragment))
    combined = []
    for part in result:
        if part[0] == "code" and combined and combined[-1][0] == "code":
            combined[-1][1] += "\n\n" + part[1]
        else:
            combined.append(part)
    return combined


def migration_matches(source: str, output: str, version: str) -> bool:
    original, translated = migration_signature(source, version), migration_signature(output, version)
    return [p for p in original if p[0] != "code_inline"] == [p for p in translated if p[0] != "code_inline"]


def has_annotation(original: Unit, output: Unit) -> bool:
    expected = annotation_text(without_anchors(original.text))
    return any(expected == annotation_text(match[1]) or expected == annotation_text(unescape(match[1]))
               for match in COMMENT.finditer(output.text))


def align_existing(originals: list[Unit], localized: list[Unit], source: str, version: str) -> list[Unit]:
    aligned, position = [], 0
    for index, original in enumerate(originals):
        if (original.kind == "html_block" and original.text.strip().startswith("<style>") and
                (position >= len(localized) or not localized[position].text.strip().startswith("<style>"))):
            offset = localized[position].start if position < len(localized) else aligned[-1].end
            aligned.append(Unit("html_block", "", offset, offset, original.context, True))
            continue
        if position >= len(localized):
            raise SyncError("needs_mapping", "기존 번역에 대응하는 구조 단위가 없습니다.")
        output = localized[position]
        position += 1
        following = originals[index + 1] if index + 1 < len(originals) else None
        if has_annotation(original, output) or position < len(localized) and has_annotation(original, localized[position]):
            while position < len(localized):
                extra = localized[position]
                clean = without_annotations(extra.text, source)
                foreign_comments = [m for m in COMMENT.finditer(extra.text)
                                    if annotation_text(m[1]) != annotation_text(without_anchors(original.text))]
                if (following and has_annotation(following, extra) or foreign_comments or
                        extra.kind not in {"paragraph", "bullet_list", "ordered_list"} or
                        following and not has_annotation(original, extra) and migration_matches(following.text, clean, version)):
                    break
                output = Unit(output.kind, output.text + extra.text, output.start, extra.end, output.context, output.fixed)
                position += 1
        if original.kind in {"code_block", "fence"}:
            expected = migration_signature(original.text, version)
            while position < len(localized) and localized[position].kind in {"code_block", "fence"}:
                current = migration_signature(output.text, version)
                extra = localized[position]
                extra_signature = migration_signature(extra.text, version)
                if len(expected) != 1 or len(current) != 1 or len(extra_signature) != 1:
                    break
                combined = current[0][1] + "\n\n" + extra_signature[0][1]
                if not expected[0][1].startswith(combined):
                    break
                output = Unit(output.kind, output.text + extra.text, output.start, extra.end, output.context, output.fixed)
                position += 1
        aligned.append(output)
    if position != len(localized):
        raise SyncError("needs_mapping", "원문과 기존 번역의 구조 단위 수가 다릅니다.")
    return aligned


def protect(source: str) -> tuple[str, list[str]]:
    if re.search(r"⟦P\d+⟧", source):
        raise SyncError("reserved_marker", "원문에 예약된 보호 토큰이 있습니다.")
    environment = {}
    PARSER.parse(source, environment)
    offsets = [0]
    for line in source.splitlines(keepends=True):
        offsets.append(offsets[-1] + len(line))
    spans = [(offsets[ref["map"][0]], offsets[ref["map"][1]])
             for ref in environment.get("references", {}).values()]
    spans.extend((match.start(), match.end()) for match in PROTECTED.finditer(source))
    merged = []
    for start, end in sorted(spans):
        if merged and start < merged[-1][1]:
            merged[-1] = (merged[-1][0], max(end, merged[-1][1]))
        else:
            merged.append((start, end))
    values, parts, position = [], [], 0
    for start, end in merged:
        parts.extend([source[position:start], f"⟦P{len(values)}⟧"])
        values.append(source[start:end])
        position = end
    return "".join(parts) + source[position:], values


def restore(source: str, values: list[str]) -> str:
    for index, value in enumerate(values):
        source = source.replace(f"⟦P{index}⟧", value)
    return source


def number_context(fields: dict[str, list[str]]) -> dict:
    numbers = {key: {f"⟦P{index}⟧": value for index, value in enumerate(values)
                     if re.fullmatch(r"\d+(?:[.,]\d+)*", value)} for key, values in fields.items()}
    return {key: values for key, values in numbers.items() if values}


def document_marker_context(fields: dict[str, list[str]]) -> dict:
    context = {"numbers": number_context(fields)}
    inline = {}
    for key, values in fields.items():
        for index, value in enumerate(values):
            if value.startswith("`"):
                label = value
            elif link := re.match(rf"({LINK_LABEL})(?:\(|\[)", value):
                label = link[1][1:-1]
            else:
                continue
            inline.setdefault(key, {})[f"⟦P{index}⟧"] = label
    if inline:
        context["inline"] = inline
    return context


def unit_context(units: list[Unit], index: int) -> dict:
    return {"context": units[index].context,
            "previous": units[index - 1].text[-500:] if index else "",
            "following": units[index + 1].text[:500] if index + 1 < len(units) else ""}


def input_key(units: list[Unit], index: int) -> str:
    unit = units[index]
    return fingerprint({"text": unit.text, "kind": unit.kind, **unit_context(units, index), "policy": POLICY})


def identity(unit: Unit) -> str:
    return fingerprint([unit.kind, unit.text.strip(), unit.context])


def matching_records(units: list[Unit], old_units: list[Unit], records: list[dict],
                     inputs: list[str]) -> dict[int, dict]:
    def positions(items, keys):
        groups = defaultdict(list)
        for index, unit in enumerate(items):
            groups[unit.kind, unit.text, keys[index] if keys is not None else None].append(index)
        return groups

    matches, used = {}, set()
    def match(keys=None, old_keys=None):
        old = positions(old_units, old_keys)
        for group, indices in positions(units, keys).items():
            previous = old.get(group, [])
            if len(indices) != len(previous) or (keys is None and len(indices) > 1):
                continue
            remaining = [i for i in indices if i not in matches]
            available = [i for i in previous if i not in used]
            for index, prior in zip(remaining, available, strict=True):
                matches[index] = records[prior]
                used.add(prior)

    # 문맥이 같은 원문을 먼저 연결하고, 같은 절의 반복 문장은 등장 순서를 유지한다.
    match(inputs, [record["input"] for record in records])
    match([unit.context for unit in units], [unit.context for unit in old_units])
    # 제목까지 바뀐 경우 문서 양쪽에서 한 번만 나오는 원문을 재사용한다.
    match()
    return matches


def needs_translation(masked: str, *, table_row: bool = False) -> bool:
    text = re.sub(r"⟦P\d+⟧", "", masked)
    if table_row:
        text = "".join(cell for cell in text.split("|") if cell.strip() not in PRESERVED_NAMES)
    return any(char.isalpha() for char in text)


def translate_table(body: str, translator: Translator, payload: dict) -> str:
    lines = body.splitlines()
    if len(lines) < 2:
        raise SyncError("table_structure", "표 머리글·구분선이 없습니다.")
    rows, pending, markers = lines.copy(), {}, {}
    size = 0
    def flush():
        if not pending:
            return
        def validate(raw):
            values = translated_fields(raw, pending, payload["locale"])
            for key, value in values.items():
                if "\n" in value or value.count("|") != pending[key].count("|"):
                    raise SyncError("table_structure", "표 행의 열 수 또는 줄 수가 변경됐습니다.")
            restored = {key: restore(value, markers[key]) for key, value in values.items()}
            indices = [0, 1, *(int(key) for key in pending if key != "0")]
            original = "\n".join(lines[i] for i in indices)
            translated = "\n".join(restored.get(str(i), lines[i]) for i in indices)
            if signature(translated) != signature(original):
                raise SyncError("table_structure", "번역이 표의 Markdown 구조를 변경했습니다.")
            return restored
        values = translator.translate({**payload, "header": lines[0], "fields": pending,
                                       **document_marker_context(markers),
                                       "output": "JSON object with exactly the same row IDs; keep each row on one line"}, validate)
        for key, value in values.items():
            rows[int(key)] = value
        pending.clear()
        markers.clear()
    for index, line in enumerate(lines):
        if index == 1:
            continue
        masked, protected = protect(line)
        if not needs_translation(masked, table_row=True):
            continue
        key = str(index)
        row_size = len(json.dumps({key: masked, **document_marker_context({key: protected})}, ensure_ascii=False).encode())
        if pending and size + row_size > 12000:
            flush()
            size = 0
        pending[key], markers[key] = masked, protected
        size += row_size
    flush()
    return "\n".join(rows)


def map_existing(source: str, translated: str, *, version: str, trusted: bool = False) -> dict:
    source = normalized(source, version)
    original_units, localized = split(source), annotated_units(translated, source)
    localized = align_existing(original_units, localized, source, version)
    if len(original_units) != len(localized):
        raise SyncError("needs_mapping", "원문과 기존 번역의 구조 단위 수가 다릅니다.")
    records = []
    for index, (original, output) in enumerate(zip(original_units, localized, strict=True)):
        clean = without_annotations(output.text, source)
        omitted_style = not clean and original.kind == "html_block" and original.text.strip().startswith("<style>")
        if (not omitted_style and not migration_matches(original.text, clean, version)
                and (original.fixed or not has_annotation(original, output))):
            raise SyncError("needs_mapping", f"기존 번역 구조를 확인할 수 없습니다: 단위 {index + 1}")
        if (not trusted and not original.fixed and original.text.strip() != clean.strip()
                and original.kind not in {"blockquote", "table", "bullet_list", "ordered_list"}):
            annotated = " ".join(annotation_text(m[1]) for m in COMMENT.finditer(output.text))
            source_text = annotation_text(without_anchors(original.text))
            if source_text not in annotated:
                prose = [t.content for t in tokens(original.text) if t.type == "inline"]
                if original.kind == "html_block" and re.search(r"<table\b", original.text):
                    prose = [re.sub(r"</?table\b[^>]*>", "", original.text).strip()]
                mapped = prose and all(annotation_text(p) in annotated or annotation_text(p) in unescape(annotated) for p in prose)
                if not mapped:
                    raise SyncError("needs_mapping", f"기존 번역의 원문 대응이 불명확합니다: 단위 {index + 1}")
        records.append({"id": f"{identity(original)[:20]}-{index}",
                        "input": input_key(original_units, index), "start": output.start, "end": output.end,
                        "output_hash": digest(output.text)})
    if "".join(translated[r["start"]:r["end"]] for r in records) != translated:
        raise SyncError("needs_mapping", "기존 번역 바이트를 그대로 조립할 수 없습니다.")
    return {"policy": POLICY, "source_hash": digest(source), "output_hash": digest(translated), "units": records}


def render(source: str, *, version: str, locale: str, framework: str, document: str,
           translator: Translator, previous_source: str | None = None,
           previous_output: str | None = None, state: dict | None = None) -> tuple[str, dict]:
    current = normalized(source, version)
    previous = normalized(previous_source, version) if previous_source is not None else None
    if previous_output is not None and previous is not None:
        if state is None:
            state = map_existing(previous, previous_output, version=version)
        if state.get("source_hash") != digest(previous):
            raise SyncError("state_mismatch", "저장한 원문 해시와 공개 원문이 다릅니다.")
        edited = state.get("output_hash") != digest(previous_output)
        if edited and current != previous:
            raise SyncError("manual_conflict", "원문과 수동 번역이 함께 변경됐습니다.")
        if edited or state.get("policy") != POLICY:
            adopted = map_existing(previous, previous_output, version=version, trusted=edited)
            for old, new in zip(state["units"], adopted["units"], strict=True):
                new["id"] = old["id"]
            state = adopted
        if current == previous:
            return previous_output, state
    units = split(current)
    old_units = split(previous) if previous is not None else []
    old_records = state.get("units", []) if state else []
    if state and len(old_records) != len(old_units):
        raise SyncError("state_mismatch", "저장한 번역 단위와 원문이 일치하지 않습니다.")
    inputs = [input_key(units, i) for i in range(len(units))]
    matches = matching_records(units, old_units, old_records, inputs) if old_records else {}
    used_ids = {prior["id"] for prior in matches.values()}
    results, records, pending = [], [], []
    def flush():
        if not pending:
            return
        fields = {str(item["index"]): item["masked"] for item in pending}
        def validate(raw):
            values = translated_fields(raw, fields, locale)
            restored = {}
            for item in pending:
                key = str(item["index"])
                result = restore(values[key], item["protected"])
                expected = signature(item["body"])
                actual = signature(result)
                if actual.count(["em_open"]) < expected.count(["em_open"]):
                    raise SyncError("markdown_structure", f"field {key}: missing italic emphasis. "
                                    "Use *text* when underscores touch adjacent letters.")
                if actual != expected:
                    expected_bold = expected.count(["strong_open"])
                    actual_bold = actual.count(["strong_open"])
                    if actual_bold < expected_bold:
                        hint = f"field {key}: expected {expected_bold} bold spans, got {actual_bold}. Preserve **...**."
                        if marker := re.search(r"\*\*(⟦P\d+⟧)\*\*", item["masked"]):
                            particle = "는" if locale == "ko" else "は"
                            hint += (f" Put particles inside the closing ** for every bold marker, "
                                     f"e.g. **{marker[1]}{particle}**.")
                        raise SyncError("markdown_structure", hint)
                    raise SyncError("markdown_structure", f"번역이 Markdown 구조를 변경했습니다: {key}")
                restored[key] = result
            return restored
        payload = {"locale": locale, "framework": framework, "document": document,
                   "units": [{"id": str(item["index"]), **item["context"]} for item in pending],
                   **document_marker_context({str(item["index"]): item["protected"] for item in pending}),
                   "fields": fields, "output": "JSON object with exactly the same field IDs; preserve each field's Markdown structure"}
        translated = translator.translate(payload, validate)
        for item in pending:
            results[item["index"]] = item["leading"] + annotate(item["body"]) + translated[str(item["index"])] + item["trailing"]
        pending.clear()
    for index, unit in enumerate(units):
        prior = matches.get(index)
        if prior:
            identifier = prior["id"]
        else:
            prefix, suffix = identity(unit)[:20], index
            while f"{prefix}-{suffix}" in used_ids:
                suffix += 1
            identifier = f"{prefix}-{suffix}"
            used_ids.add(identifier)
        output = None
        if prior and previous_output is not None:
            output = previous_output[prior["start"]:prior["end"]]
            if digest(output) != prior["output_hash"]:
                raise SyncError("state_mismatch", "기존 번역 조각의 해시가 다릅니다.")
        elif unit.fixed:
            if unit.heading_span:
                start, end = unit.heading_span
                output = unit.text[:start] + annotate(unit.text[start:end].rstrip("\r\n")) + unit.text[start:]
            else:
                output = unit.text
        else:
            leading = re.match(r'\A(?:\s|<a\s+(?:name|id)=["\'][^"\']+["\']\s*>\s*</a>)*', unit.text)[0]
            body = unit.text[len(leading):].rstrip()
            masked, protected = protect(body)
            context = unit_context(units, index)
            trailing = unit.text[len(unit.text.rstrip()):]
            if not needs_translation(masked):
                output = unit.text
            elif unit.kind == "table":
                flush()
                payload = {"locale": locale, "framework": framework, "document": document, **context}
                translated = translate_table(body, translator, payload)
                if signature(translated) != signature(body):
                    raise SyncError("table_structure", "조립한 표의 구조가 원문과 다릅니다.")
                output = leading + annotate(body) + translated + trailing
            else:
                size = len(json.dumps({"text": masked, **context,
                                       **document_marker_context({str(index): protected})}, ensure_ascii=False).encode())
                if pending and (len(pending) >= 8 or size + sum(item["size"] for item in pending) > 12000):
                    flush()
                pending.append({"index": index, "masked": masked, "protected": protected, "body": body,
                                "leading": leading, "trailing": trailing, "context": context, "size": size})
        results.append(output)
        records.append({"id": identifier, "input": inputs[index]})
    flush()
    if previous_output and results and not FRONTMATTER.match(current) and not FRONTMATTER.match(results[0]):
        metadata = FRONTMATTER.match(previous_output)
        if metadata:
            results[0] = metadata[0] + results[0]
    position = 0
    for output, record in zip(results, records, strict=True):
        record.update(start=position, end=position + len(output), output_hash=digest(output))
        position += len(output)
    result = "".join(results)
    map_existing(current, result, version=version)
    return result, {"policy": POLICY, "source_hash": digest(current), "output_hash": digest(result), "units": records}
