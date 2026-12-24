import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout, redirect_stderr
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from content_sync.collections import sidebar, source_warnings
from content_sync.common import SyncError
from content_sync.documents import FRONTMATTER, POLICY, map_existing, protect, render, signature, split, translate_table, without_anchors, without_annotations
from content_sync.provider import ProviderConfig, Reply, Translator
from content_sync.publication import Reader, apply_candidates, candidate
from content_sync.records import build_records
from content_sync.runner import emit_source_warnings, run_units
from content_sync.sources import Snapshot
from content_sync.targets import Target


class PipelineTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ, {'GITHUB_ACTIONS': 'false'})
        environment.start()
        self.addCleanup(environment.stop)
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name) / 'repo'
        self.root.mkdir()
        self.cache = Path(self.directory.name) / 'cache'

    def translator(self):
        def adapter(config, prompt, timeout):
            payload, _ = json.JSONDecoder().raw_decode(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            fields = {key: ('번역 ' if payload['locale'] == 'ko' else '翻訳 ') + value for key, value in payload['fields'].items()}
            return Reply(json.dumps(fields, ensure_ascii=False))
        return Translator(ProviderConfig('cli', 'test'), cache=self.cache / 'chunks', adapter=adapter)

    def write(self, path, value):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(value)

    def test_document_normalization_handles_long_malformed_whitespace(self):
        cases = {
            'frontmatter': "split('---' + '\\n' * 100000 + 'Body\\n')",
            'anchor': "split('\\n' * 100000 + 'Body\\n')",
            'annotation_heading': "annotation_text('# Heading' + ' ' * 100000 + 'end')",
            'migration_heading': "migration_signature('# Heading' + ' ' * 100000 + 'end', 'main')",
            'unclosed_classes': "annotation_text('# Heading' + ' {.unclosed' * 20000)",
            'unclosed_anchors': "without_anchors('<a \\n' * 20000)",
            'anchor_without_id': "split('<a ' + ' ' * 100000 + '>text</a>\\n')",
        }
        for name, expression in cases.items():
            with self.subTest(case=name):
                result = subprocess.run(
                    [sys.executable, '-c',
                     'from content_sync.documents import annotation_text, migration_signature, split, without_anchors; ' + expression],
                    cwd=Path(__file__).resolve().parents[2] / 'content-sync',
                    capture_output=True, text=True, timeout=5,
                )
                self.assertEqual(result.returncode, 0, result.stderr)

    def test_anchor_removal_preserves_legacy_blank_lines_and_offsets(self):
        cases = [
            ('# Guide\n\nText.\n\n<a name="one"></a>\n\nMore.\n', '# Guide\n\nText.\n\nMore.\n'),
            ('# Guide\n\n<a name="one"></a>\n<a id="alias"></a>\n## Heading\n', '# Guide\n\n\n## Heading\n'),
            (' \n\t<a name="one"></a>\nBody\n', '\nBody\n'),
            ('<a name="x<y"></a>\n\n<a\n name="multi"></a>', ''),
            ('<a   >text</a>\n', '<a   >text</a>\n'),
            ('<a \n\t id="one"></a>\nBody\n', '\nBody\n'),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertEqual(without_anchors(source), expected)
                masked = without_anchors(source, mask=True)
                self.assertEqual(len(masked), len(source))
                self.assertEqual([i for i, char in enumerate(masked) if char == '\n'],
                                 [i for i, char in enumerate(source) if char == '\n'])

    def test_frontmatter_keeps_legacy_delimiter_and_whitespace_selection(self):
        cases = [
            ('---\ntitle: Guide\n---\n\nBody', '---\ntitle: Guide\n---\n\n'),
            ('---\n\n---\nBody\n---\nTail', '---\n\n---\nBody\n---\n'),
            ('---\n\n---\nTail', '---\n\n---\n'),
        ]
        for source, expected in cases:
            with self.subTest(source=source):
                self.assertEqual(FRONTMATTER.match(source).group(), expected)
        self.assertIsNone(FRONTMATTER.match('---\n---\nTail'))

    def test_heading_class_normalization_keeps_padding_and_multiline_attributes(self):
        from content_sync.documents import annotation_text, migration_signature
        for source in ('## `get()`   {.method .extra}\n\n', '## `get()`\n\t{.method}\n',
                       '## `get()` {.메서드}\r\n'):
            with self.subTest(source=source):
                self.assertEqual(annotation_text(source), '## `get()`')
                self.assertEqual(migration_signature(source, 'main'), signature('## `get()`'))
        self.assertEqual(annotation_text('## Heading {.bad{class}'), '## Heading {.bad{class}')

    def test_indented_headings_preserve_source_annotations_and_reuse(self):
        for indentation in ('', ' ', '  ', '   '):
            with self.subTest(indentation=len(indentation)):
                heading = f'{indentation}#### Monolog Processors'
                source = f'# Logging\n\n{indentation}<a name="monolog-processors"></a>\n{heading}\n'
                translator = self.translator()
                output, state = render(source, version='10.x', locale='ko', framework='php',
                                       document='logging.md', translator=translator)
                self.assertIn(f'<!-- {heading} -->\n{heading}\n', output)
                self.assertEqual(without_annotations(output, source), source)
                changed = source.replace('Monolog Processors', 'Monolog Record Processors')
                updated, updated_state = render(changed, version='10.x', locale='ko', framework='php',
                    document='logging.md', translator=translator,
                    previous_source=source, previous_output=output, state=state)
                self.assertEqual(without_annotations(updated, changed), changed)
                self.assertEqual(updated.count('<!--'), 2)
                self.assertNotIn('<!-- ' + heading + ' -->', updated)
                repeated = render(changed, version='10.x', locale='ko', framework='php',
                    document='logging.md', translator=translator,
                    previous_source=changed, previous_output=updated, state=updated_state)
                self.assertEqual(repeated, (updated, updated_state))
                self.assertEqual(translator.calls, 0)

    def test_parser_heading_boundaries_preserve_metadata_anchors_and_non_atx_titles(self):
        for heading in ('Title\n=====', 'First line\nSecond line\n---', '##\tTab', '###'):
            with self.subTest(heading=heading):
                source = '---\nslug: /\n---\n\n<a name="title"></a>\n' + heading + '\n'
                translator = self.translator()
                result, state = render(source, version='13.x', locale='ko', framework='php',
                                       document='guide.md', translator=translator)
                self.assertTrue(result.startswith('---\nslug: /\n---\n\n<a name="title"></a>\n<!--'))
                self.assertTrue(result.endswith('-->\n' + heading + '\n'))
                self.assertEqual(without_annotations(result, source), source)
                self.assertEqual(len(state['units']), 1)
                self.assertEqual(translator.calls, 0)

    def test_broken_inline_emphasis_is_repaired_before_caching(self):
        for prose, broken, fixed in [
            ('**`run`** starts.', '**`run`**은 시작합니다.', '**`run`은** 시작합니다.'),
            ('Use *only* here.', '여기에서만* 사용합니다.', '여기에서*만* 사용합니다.'),
        ]:
            for table in (False, True):
                with self.subTest(prose=prose, table=table):
                    translator = self.translator()
                    source = f'| Action |\n| --- |\n| {prose} |\n' if table else prose + '\n'
                    def adapter(config, prompt, timeout):
                        value = broken if translator.calls == 1 else fixed
                        masked = value.replace('`run`', '⟦P0⟧')
                        return Reply(json.dumps({'0': '| 작업 |', '2': f'| {masked} |'} if table else {'0': masked}))
                    translator.adapter = adapter
                    result, _ = render(source, version='13.x', locale='ko', framework='php',
                                       document='guide.md', translator=translator)
                    self.assertIn(fixed, result)
                    self.assertEqual([event['action'] for event in translator.attempts], ['repair', 'success'])

    def test_provider_list_repair_keeps_particles_inside_bold_markers(self):
        source = '1. **`providers`** registers providers.\n2. **`boot`** runs once.\n'
        for locale, particle, first, second in [
            ('ko', '는', '프로바이더를 등록합니다.', '한 번 실행됩니다.'),
            ('ja', 'は', 'プロバイダーを登録します。', '一度実行されます。'),
        ]:
            with self.subTest(locale=locale):
                translator = self.translator()
                broken = f'⟦P0⟧. **⟦P1⟧**{particle} {first}\n⟦P2⟧. **⟦P3⟧**{particle} {second}'
                fixed = broken.replace(f'**{particle}', f'{particle}**')

                def adapter(config, prompt, timeout):
                    if translator.calls == 1:
                        return Reply(json.dumps({'0': broken}))
                    self.assertIn('field 0', prompt)
                    self.assertIn('expected 2 bold spans, got 0', prompt)
                    self.assertIn(f'**⟦P1⟧{particle}**', prompt)
                    return Reply(json.dumps({'0': fixed}))

                translator.adapter = adapter
                result, _ = render(source, version='0.x', locale=locale, framework='rust',
                                   document='packages.md', translator=translator)
                self.assertEqual(signature(without_annotations(result, source)), signature(source))
                self.assertEqual([event['action'] for event in translator.attempts], ['repair', 'success'])

    def test_warning_repair_identifies_missing_japanese_emphasis(self):
        source = '> [!WARNING]\n> This rule only _implies_ that the attribute is required.\n'
        translator = self.translator()

        def adapter(config, prompt, timeout):
            if translator.calls == 1:
                return Reply(json.dumps({'0': '> ⟦P0⟧\n> 必須であることを_示す_だけです。'}))
            self.assertIn('field 0', prompt)
            self.assertIn('*text*', prompt)
            return Reply(json.dumps({'0': '> ⟦P0⟧\n> 必須であることを*示す*だけです。'}))

        translator.adapter = adapter
        result, _ = render(source, version='13.x', locale='ja', framework='php',
                           document='validation.md', translator=translator)
        self.assertIn('> [!WARNING]\n> 必須であることを*示す*だけです。', result)
        self.assertEqual([event['action'] for event in translator.attempts], ['repair', 'success'])

    def test_inline_signature_allows_reordering_but_preserves_protected_values(self):
        source = 'Use **only** `run` with [guide](guide.md), ![icon](icon.png) and <kbd>A</kbd>.'
        reordered = '<kbd>A</kbd> ![아이콘](icon.png) [안내](guide.md) `run` **만** 사용합니다.'
        self.assertEqual(signature(source), signature(reordered))
        plain = reordered.replace('**', '')
        self.assertNotEqual(signature(source), signature(plain))
        expected = signature(source, check_emphasis=False)
        self.assertEqual(expected, signature(plain, check_emphasis=False))
        for value in ('run', 'guide.md', 'icon.png', 'kbd'):
            with self.subTest(value=value):
                self.assertNotEqual(expected, signature(plain.replace(value, 'other'), check_emphasis=False))

    def test_legacy_emphasis_differences_do_not_invalidate_existing_units(self):
        source = 'Use *only* here.\n'
        output = '<!-- Use *only* here. -->\n여기에서만 사용합니다.\n'
        state = map_existing(source, output, version='13.x')
        self.assertNotIn('reusable', state['units'][0])

    def test_master_root_api_link_uses_latest_stable_version(self):
        source = ('- ## Basics\n    - [API Documentation](https://api.laravel.com/docs/12.x)\n'
                  '- [API Documentation](https://api.laravel.com/docs/12.x)\n')
        result = sidebar(source, 'php', 'master', set(), latest_stable='13.x')['tutorialSidebar']
        self.assertEqual(result[0]['items'][0]['href'], 'https://api.laravel.com/docs/12.x/')
        self.assertEqual(result[1]['href'], 'https://api.laravel.com/docs/13.x/')
        stable = sidebar(source, 'php', '12.x', set(), latest_stable='13.x')['tutorialSidebar']
        self.assertEqual(stable[1]['href'], 'https://api.laravel.com/docs/12.x/')

    def test_collection_passes_published_stable_version_to_master_sidebar(self):
        from content_sync.collections import build_collection
        target = Target('docs.php', 'documents', versions=('master', '13.x', '12.x'))
        self.write(target.versions_path(), b'["master", "13.x", "12.x"]')
        snapshot = Snapshot(target.id, 'master', 'one', {
            'documentation.md': b'- [API Documentation](https://api.laravel.com/docs/12.x)\n',
            'a.md': b'# Guide\n',
        }, [], {'complete': True})
        files, _ = build_collection(snapshot, target, Reader(self.root), self.translator())
        self.assertEqual(json.loads(files[target.sidebar_path('master')])['tutorialSidebar'][0]['href'],
                         'https://api.laravel.com/docs/13.x/')

    def test_name_only_document_units_survive_render_validation(self):
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps(payload['fields']))
        translator.adapter = adapter
        source = '# Packages\n\n**Passport**\n\n**whereBetween / orWhereBetween**\n'
        for locale in ('ko', 'ja'):
            result, _ = render(source, version='13.x', locale=locale, framework='php',
                               document='packages.md', translator=translator)
            self.assertEqual(without_annotations(result, source), source)

    def table_translator(self):
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({key: value.replace('Method', '메서드').replace('Description', '설명')
                                    .replace('Run task every day.', '매일 작업을 실행합니다.')
                                    .replace('Run task.', '작업을 실행합니다.')
                                    for key, value in payload['fields'].items()}, ensure_ascii=False))
        translator.adapter = adapter
        return translator

    def test_table_rows_are_batched_without_changing_structure(self):
        source = '| Method | Description |\n| --- | --- |\n' + ''.join(
            f'| `task{index}()` | Run task every day. |\n' for index in range(40))
        translator = self.table_translator()
        result, state = render(source, version='12.x', locale='ko', framework='php',
                               document='scheduling.md', translator=translator)
        self.assertEqual(signature(without_annotations(result, source)), signature(source))
        self.assertEqual(translator.calls, 1)
        self.assertEqual(without_annotations(result, source).count('매일 작업'), 40)
        repeated, _ = render(source, version='12.x', locale='ko', framework='php',
                             document='scheduling.md', translator=translator,
                             previous_source=source, previous_output=result, state=state)
        self.assertEqual(repeated, result)
        self.assertEqual(translator.calls, 1)

    def test_table_skips_model_rows_but_translates_headers_and_prose(self):
        source = ('| Provider | Model |\n| --- | --- |\n| Laravel Cloud | `model-1` |\n'
                  '| Anthropic | `model-2` |\n| ElevenLabs | - |\n| Gemini | Run task. |')
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            self.assertEqual(payload['fields'], {'0': '| Provider | Model |', '5': '| Gemini | Run task. |'})
            return Reply(json.dumps({'0': '| 프로바이더 | 모델 |', '5': '| Gemini | 작업을 실행합니다. |'}))
        translator.adapter = adapter
        result = translate_table(source, translator, {'locale': 'ko'})
        self.assertEqual(result, source.replace('Provider | Model', '프로바이더 | 모델')
                         .replace('Run task.', '작업을 실행합니다.'))

    def test_protected_toc_with_trailing_anchor_skips_translation(self):
        source = '# Events\n\n- [Introduction](#intro)\n    - [Events](#events)\n\n<a name="intro"></a>\n## Introduction\n'
        translator = self.translator()
        result, _ = render(source, version='0.x', locale='ja', framework='go',
                           document='events.md', translator=translator)
        self.assertEqual(translator.calls, 0)
        self.assertEqual(without_annotations(result, source), source)

    def test_large_table_splits_batches_and_preserves_each_row(self):
        source = '| Method | Description |\n| --- | --- |\n' + ''.join(
            f'| `task{index}()` | Run task. {"More details. " * 40}|\n' for index in range(60))
        translator = self.table_translator()
        result = translate_table(source, translator, {'locale': 'ko'})
        self.assertGreater(translator.calls, 1)
        self.assertLess(translator.calls, 10)
        self.assertEqual(result.splitlines()[1], '| --- | --- |')
        self.assertEqual(len(result.splitlines()), len(source.splitlines()))
        for index in range(60):
            self.assertEqual(result.count(f'`task{index}()`'), 1)

    def test_table_batches_reject_row_column_and_marker_changes(self):
        source = '| Task | Time |\n| --- | --- |\n| `run()` | Every 5 minutes |'
        for defect in ('missing_row', 'extra_row', 'column', 'newline', 'marker'):
            with self.subTest(defect=defect):
                translator = self.translator()
                def adapter(config, prompt, timeout):
                    payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
                    values = {key: '번역 ' + value for key, value in payload['fields'].items()}
                    if defect == 'missing_row':
                        del values['2']
                    elif defect == 'extra_row':
                        values['3'] = '추가 행'
                    elif defect == 'column':
                        values['2'] += '| 추가 열 |'
                    elif defect == 'newline':
                        values['2'] += '\n추가 행'
                    else:
                        values['2'] = values['2'].replace('⟦P0⟧', '')
                    return Reply(json.dumps(values, ensure_ascii=False))
                translator.adapter = adapter
                with self.assertRaises(SyncError):
                    translate_table(source, translator, {'locale': 'ko'})

    def test_document_numeric_markers_include_their_values(self):
        source = '5 tips for Laravel 13 in 2027.\n'
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            self.assertEqual(payload.get('numbers'), {'0': {'⟦P0⟧': '5', '⟦P1⟧': '13', '⟦P2⟧': '2027'}})
            return Reply(json.dumps({'0': '⟦P2⟧년 Laravel ⟦P1⟧ 팁 ⟦P0⟧가지.'}, ensure_ascii=False))
        translator.adapter = adapter
        result, _ = render(source, version='13.x', locale='ko', framework='php',
                           document='tips.md', translator=translator)
        self.assertEqual(without_annotations(result, source), '2027년 Laravel 13 팁 5가지.\n')

    def test_document_inline_context_preserves_code_and_link_markers(self):
        source = ('Set `OPENAI_API_KEY` and [check it](#check) after 5 minutes.\n\n'
                  '| Event | When |\n| --- | --- |\n| `Logout` | Call `logout()`. |\n')
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            if 'header' in payload:
                self.assertEqual(payload['inline'], {'2': {'⟦P0⟧': '`Logout`', '⟦P1⟧': '`logout()`'}})
                return Reply(json.dumps({'0': '| 이벤트 | 시점 |', '2': '| ⟦P0⟧ | ⟦P1⟧을 호출합니다. |'}))
            self.assertEqual(payload['inline'], {'0': {'⟦P0⟧': '`OPENAI_API_KEY`', '⟦P1⟧': 'check it'}})
            self.assertEqual(payload['numbers'], {'0': {'⟦P2⟧': '5'}})
            return Reply(json.dumps({'0': '⟦P0⟧를 설정하고 ⟦P2⟧분 후에 확인합니다(⟦P1⟧).'}))
        translator.adapter = adapter
        result, _ = render(source, version='0.x', locale='ko', framework='rust',
                           document='ai.md', translator=translator)
        self.assertEqual(without_annotations(result, source),
                         '`OPENAI_API_KEY`를 설정하고 5분 후에 확인합니다([check it](#check)).\n\n'
                         '| 이벤트 | 시점 |\n| --- | --- |\n| `Logout` | `logout()`을 호출합니다. |\n')

    def test_home_numeric_markers_include_their_values(self):
        target = Target('home.articles', 'articles')
        snapshot = Snapshot(target.id, None, 'one', {}, [{'id': 'one', 'title': '5 tips for Laravel 13 in 2027',
                            'author': 'Author', 'publishedAt': '2026-12-01T00:00:00+00:00', 'url': 'https://laravel.com/blog/one'}], {'complete': True})
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            self.assertEqual(payload.get('numbers'), {'title': {'⟦P0⟧': '5', '⟦P1⟧': '13', '⟦P2⟧': '2027'}})
            value = ('⟦P2⟧년 Laravel ⟦P1⟧ 팁 ⟦P0⟧가지' if payload['locale'] == 'ko'
                     else '⟦P2⟧年のLaravel ⟦P1⟧の⟦P0⟧つのヒント')
            return Reply(json.dumps({'title': value}, ensure_ascii=False))
        translator.adapter = adapter
        files = build_records(snapshot, target, Reader(self.root), translator, datetime.now(timezone.utc))
        self.assertEqual(json.loads(files['src/generated/ko/articles.json'])[0]['title'], '2027년 Laravel 13 팁 5가지')
        self.assertEqual(json.loads(files['src/generated/ja/articles.json'])[0]['title'], '2027年のLaravel 13の5つのヒント')

    def test_asset_and_license_source_change_preserves_unadopted_manual_edits(self):
        from content_sync.collections import build_collection
        target = Target('docs.go', 'documents', versions=('main',))
        snapshot = Snapshot(target.id, 'main', 'one', {
            'documentation.md': b'- [Guide](guide.md)\n', 'guide.md': b'# Guide\n',
            'license.md': b'MIT License\n', 'image.svg': b'<svg/>',
        }, [], {'complete': True})
        files, _ = build_collection(snapshot, target, Reader(self.root), self.translator())
        for path, value in files.items():
            self.write(path, value)
        for name in ('license.md', 'image.svg'):
            with self.subTest(name=name):
                path = target.locale_path('main', name, 'ko')
                self.write(path, b'manual edit')
                changed = Snapshot(target.id, 'main', 'two', {**snapshot.files, name: b'updated source'}, [], {'complete': True})
                with self.assertRaisesRegex(SyncError, '함께 변경'):
                    build_collection(changed, target, Reader(self.root), self.translator())
                self.assertEqual((self.root / path).read_bytes(), b'manual edit')
                self.write(path, files[path])

    def test_home_fields_are_translated_together(self):
        target = Target('home.events', 'events')
        rows = [{'id': 'one', 'title': 'Community meetup', 'format': 'Laravel Meetup',
                 'date': '2026-12-20', 'endDate': '2026-12-20', 'location': 'Tokyo',
                 'url': 'https://laravel.com/community'}]
        snapshot = Snapshot(target.id, None, 'one', {}, rows, {'complete': True})
        translator = self.translator()
        files = build_records(snapshot, target, Reader(self.root), translator, datetime(2026, 12, 4, tzinfo=timezone.utc))
        self.assertEqual(translator.calls, 2)
        for locale, prefix in [('ko', '번역 '), ('ja', '翻訳 ')]:
            row = json.loads(files[f'src/generated/{locale}/events.json'])[0]
            for field in ('title', 'format'):
                self.assertEqual(row[field], prefix + rows[0][field])

    def test_class_heading_can_be_rendered_and_added_to_existing_document(self):
        for previous in (None, '# Methods\n\nExisting prose.\n'):
            with self.subTest(previous=previous):
                translator = self.translator()
                prior, state = (None, None) if previous is None else render(
                    previous, version='13.x', locale='ko', framework='php', document='collections.md', translator=translator)
                source = (previous or '') + '\n#### `all()` {.collection-method}\n\nReturns all items.\n'
                result, _ = render(source, version='13.x', locale='ko', framework='php', document='collections.md',
                                   translator=translator, previous_source=previous, previous_output=prior, state=state)
                self.assertEqual(signature(without_annotations(result, source)), signature(source))

    def test_skipped_heading_levels_do_not_retranslate_unrelated_methods(self):
        source = '## Strings\n\n#### first\n\nFirst paragraph.\n\n#### last\n\nLast paragraph.\n'
        translator = self.translator()
        result, state = render(source, version='13.x', locale='ko', framework='php', document='strings.md', translator=translator)
        self.assertEqual(split(source)[-1].context, '## Strings\n#### last')
        payloads = []
        adapter = translator.adapter
        def record(config, prompt, timeout):
            payloads.append(json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{'))))
            return adapter(config, prompt, timeout)
        translator.adapter = record
        added = source.replace('#### first', '#### added\n\nAdded paragraph.\n\n#### first')
        render(added, version='13.x', locale='ko', framework='php', document='strings.md', translator=translator,
               previous_source=source, previous_output=result, state=state)
        self.assertNotIn('Last paragraph.', [value for payload in payloads for value in payload['fields'].values()])

    def test_policy_remap_preserves_translation_bytes_and_unit_ids_without_calls(self):
        source = '## Strings\n\n#### first\n\nFirst paragraph.\n\n#### last\n\nLast paragraph.\n'
        translator = self.translator()
        result, state = render(source, version='13.x', locale='ko', framework='php', document='strings.md', translator=translator)
        state['policy'] = POLICY - 1
        for index, unit in enumerate(state['units']):
            unit['id'] = f'legacy-{index}'
        calls = translator.calls
        remapped, metadata = render(source, version='13.x', locale='ko', framework='php', document='strings.md',
                                    translator=translator, previous_source=source, previous_output=result, state=state)
        self.assertEqual(remapped, result)
        self.assertEqual(translator.calls, calls)
        self.assertEqual([unit['id'] for unit in metadata['units']], [unit['id'] for unit in state['units']])

    def test_multiple_new_versions_publish_one_version_list_and_current_master_api(self):
        target = Target('docs.php', 'documents', versions=('master', '14.x', '13.x'))
        def collect(target, version):
            return Snapshot(target.id, version, version, {
                'documentation.md': b'- [API Documentation](https://api.laravel.com/docs/12.x)\n',
                'guide.md': b'# Guide\n',
            }, [], {'complete': True})
        report = run_units([(target, version) for version in target.versions], root=self.root, cache=self.cache,
                           translator=self.translator(), source_loader=collect)
        self.assertEqual(report['exit_code'], 0)
        apply_candidates(self.root, report['candidates'], {target.id: target})
        self.assertEqual(json.loads((self.root / target.versions_path()).read_text()), list(target.versions))
        items = json.loads((self.root / target.sidebar_path('master')).read_text())['tutorialSidebar']
        self.assertEqual(items[0]['href'], 'https://api.laravel.com/docs/14.x/')

    def test_failed_new_version_is_not_added_to_successful_version_list(self):
        target = Target('docs.php', 'documents', versions=('master', '14.x', '13.x'))
        def collect(target, version):
            if version == '14.x':
                raise SyncError('source_http', 'HTTP 503')
            return Snapshot(target.id, version, version, {
                'documentation.md': b'- [API Documentation](https://api.laravel.com/docs/12.x)\n',
                'guide.md': b'# Guide\n',
            }, [], {'complete': True})
        report = run_units([(target, version) for version in target.versions], root=self.root, cache=self.cache,
                           translator=self.translator(), source_loader=collect)
        self.assertEqual(report['exit_code'], 1)
        apply_candidates(self.root, report['candidates'], {target.id: target})
        self.assertEqual(json.loads((self.root / target.versions_path()).read_text()), ['master', '13.x'])
        items = json.loads((self.root / target.sidebar_path('master')).read_text())['tutorialSidebar']
        self.assertEqual(items[0]['href'], 'https://api.laravel.com/docs/13.x/')

    def test_home_numeric_translation_is_reused_with_cjk_suffixes(self):
        target = Target('home.articles', 'articles')
        row = {'id': 'one', 'title': '5 tips for Laravel 13 in 2027',
               'publishedAt': '2026-12-01T00:00:00+00:00', 'url': 'https://laravel.com/blog/tips'}
        snapshot = Snapshot(target.id, None, 'one', {}, [row], {'complete': True})
        now = datetime(2026, 12, 7, tzinfo=timezone.utc)
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload, _ = json.JSONDecoder().raw_decode(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({'title': 'Laravel ⟦P1⟧의 ⟦P0⟧가지 팁 (⟦P2⟧년)' if payload['locale'] == 'ko'
                                    else 'Laravel ⟦P1⟧の⟦P0⟧つのヒント（⟦P2⟧年）'}, ensure_ascii=False))
        translator.adapter = adapter
        first = build_records(snapshot, target, Reader(self.root), translator, now)
        for path, data in first.items():
            self.write(path, data)
        calls = translator.calls
        self.assertEqual(build_records(snapshot, target, Reader(self.root), translator, now), first)
        self.assertEqual(translator.calls, calls)
        path = 'src/generated/ko/articles.json'
        corrected = json.loads(first[path]); corrected[0]['title'] = '2027년 Laravel 13의 유용한 5가지 팁'
        self.write(path, json.dumps(corrected).encode())
        self.assertEqual(json.loads(build_records(snapshot, target, Reader(self.root), translator, now)[path]), corrected)
        self.assertEqual(translator.calls, calls)
        changed = json.loads(first[path]); changed[0]['title'] = 'Laravel 13의 6가지 팁 (2027년)'
        self.write(path, json.dumps(changed).encode())
        with self.assertRaisesRegex(SyncError, '숫자'):
            build_records(snapshot, target, Reader(self.root), translator, now)

    def test_previously_validated_month_translation_is_reused_verbatim(self):
        target = Target('home.articles', 'articles')
        row = {'id': 'one', 'title': 'December Meetup', 'publishedAt': '2026-12-01T00:00:00+00:00',
               'url': 'https://laravel.com/blog/meetup'}
        snapshot = Snapshot(target.id, None, 'one', {}, [row], {'complete': True})
        now = datetime(2026, 12, 7, tzinfo=timezone.utc)
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({'title': '12월 밋업' if payload['locale'] == 'ko' else '12月のミートアップ'}, ensure_ascii=False))
        translator.adapter = adapter
        first = build_records(snapshot, target, Reader(self.root), translator, now)
        for path, data in first.items():
            self.write(path, data)
        calls = translator.calls
        self.assertEqual(build_records(snapshot, target, Reader(self.root), translator, now), first)
        self.assertEqual(translator.calls, calls)

    def test_migration_preserves_exact_bytes_and_zero_calls(self):
        source = '# Routing\n\nThe route returns `true`.\n'
        localized = '<!-- # Routing -->\n# Routing\n\n<!-- The route returns `true`. -->\n라우트는 `true`를 반환합니다.\n'
        state = map_existing(source, localized, version='13.x')
        translator = self.translator()
        result, updated = render(source, version='13.x', locale='ko', framework='php', document='routing.md',
                                 translator=translator, previous_source=source, previous_output=localized, state=state)
        self.assertEqual(result, localized)
        self.assertEqual(translator.calls, 0)

    def test_html_prose_is_translated_while_script_and_attributes_stay_fixed(self):
        source = '<div class="status"><span>Security fixes only</span></div>\n\n<script>const label = "fixed";</script>\n'
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload, _ = json.JSONDecoder().raw_decode(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({key: value.replace('Security fixes only', '보안 수정만 제공')
                                     for key, value in payload['fields'].items()}, ensure_ascii=False))
        translator.adapter = adapter
        result, _ = render(source, version='13.x', locale='ko', framework='php',
                           document='releases.md', translator=translator)
        self.assertGreater(translator.calls, 0)
        self.assertIn('보안 수정만 제공', result)
        self.assertIn('<div class="status">', result)
        self.assertIn('<script>const label = "fixed";</script>', result)
        self.assertEqual(signature(source), signature(without_annotations(result, source)))

    def test_first_sync_removes_deleted_legacy_document_and_rejects_new_manual_edit(self):
        target = Target('docs.go', 'documents', versions=('0.x',))
        files = {'documentation.md': b'- ## Basics\n    - [A](a.md)\n', 'a.md': b'# A\n\nA document.\n'}
        for name, raw in {**files, 'removed.md': b'# Removed\n'}.items():
            self.write(f'{target.legacy_source("0.x")}/{name}', raw)
        for locale in ('ko', 'ja'):
            self.write(target.locale_path('0.x', 'a.md', locale), files['a.md'])
            self.write(target.locale_path('0.x', 'removed.md', locale), b'# Removed\n')
        snapshot = Snapshot(target.id, '0.x', 'new', files, [], {'complete': True})
        report = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=self.translator(),
                           source_loader=lambda *_: snapshot)
        self.assertEqual(report['units'][0]['plan']['deleted'], ['removed.md'])
        apply_candidates(self.root, report['candidates'], {target.id: target})
        self.assertFalse((self.root / target.locale_path('0.x', 'removed.md', 'ja')).exists())
        self.write(target.locale_path('0.x', 'a.md', 'ko'), b'# A\n\nManual correction.\n')
        snapshot = Snapshot(target.id, '0.x', 'next', {'documentation.md': b'- ## Basics\n    - [B](b.md)\n',
                            'b.md': b'# B\n\nNew document.\n'}, [], {'complete': True})
        report = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=self.translator(),
                           source_loader=lambda *_: snapshot)
        self.assertEqual(report['exit_code'], 1)
        self.assertEqual(report['units'][0]['code'], 'manual_conflict')
        self.assertEqual(report['candidates'], [])

    def test_migrated_collection_with_annotated_license_is_unchanged(self):
        target = Target('docs.go', 'documents', versions=('0.x',))
        snapshot = Snapshot(target.id, '0.x', 'one', {
            'documentation.md': b'- ## Basics\n    - [A](a.md)\n',
            'a.md': b'# A\n\nA document.\n',
            'license.md': b'MIT License\n',
        }, [], {'complete': True})
        for name, raw in snapshot.files.items():
            self.write(f'{target.legacy_source("0.x")}/{name}', raw)
        for locale in ('ko', 'ja'):
            self.write(target.locale_path('0.x', 'a.md', locale), b'# A\n\n<!-- A document. -->\nA document.\n')
            self.write(target.locale_path('0.x', 'license.md', locale), b'<!-- MIT License -->\nMIT License\n')
        first = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=self.translator(),
                          source_loader=lambda *_: snapshot, mode='migrate')
        self.assertEqual(first['exit_code'], 0)
        apply_candidates(self.root, first['candidates'], {target.id: target})
        translator = self.translator()
        second = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=translator,
                           source_loader=lambda *_: snapshot)
        self.assertEqual(second['units'][0]['status'], 'unchanged')
        self.assertEqual(second['candidates'], [])
        self.assertEqual(translator.calls, 0)
        changed = Snapshot(target.id, '0.x', 'two', {**snapshot.files, 'license.md': b'Updated MIT License\n'}, [], {'complete': True})
        third = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=self.translator(),
                          source_loader=lambda *_: changed)
        apply_candidates(self.root, third['candidates'], {target.id: target})
        for locale in ('ko', 'ja'):
            self.assertEqual((self.root / target.locale_path('0.x', 'license.md', locale)).read_bytes(), b'Updated MIT License\n')

    def test_new_translation_keeps_original_heading_and_paragraph_comments(self):
        source = '# Routing\n\nThe route returns `true`.\n'
        for locale in ('ko', 'ja'):
            with self.subTest(locale=locale):
                result, _ = render(source, version='13.x', locale=locale, framework='php',
                                   document='routing.md', translator=self.translator())
                self.assertIn('<!-- # Routing -->', result)
                self.assertIn('<!-- The route returns `true`. -->', result)

    def test_updated_translation_refreshes_original_comments(self):
        old_source = '# Routing\n\nThe route returns `true`.\n'
        old_output = '<!-- # Routing -->\n# Routing\n\n<!-- The route returns `true`. -->\n라우트는 `true`를 반환합니다.\n'
        source = '# Routing\n\nThe route returns `false`.\n'
        state = map_existing(old_source, old_output, version='13.x')
        result, _ = render(source, version='13.x', locale='ko', framework='php',
                           document='routing.md', translator=self.translator(),
                           previous_source=old_source, previous_output=old_output, state=state)
        self.assertEqual(result.count('<!-- # Routing -->'), 1)
        self.assertEqual(result.count('<!-- The route returns `false`. -->'), 1)
        self.assertNotIn('<!-- The route returns `true`. -->', result)

    def test_state_omits_derived_identity_and_keeps_incremental_reuse(self):
        source = '# Routing\n\nFirst paragraph.\n\nSecond paragraph.\n'
        translated, state = render(source, version='13.x', locale='ko', framework='php',
                                   document='routing.md', translator=self.translator())
        mapped = map_existing(source, translated, version='13.x')
        for metadata in (state, mapped):
            self.assertTrue(all('identity' not in unit for unit in metadata['units']))
        translator = self.translator()
        repeated, reused = render(source, version='13.x', locale='ko', framework='php',
                                  document='routing.md', translator=translator,
                                  previous_source=source, previous_output=translated, state=state)
        self.assertEqual((repeated, reused), (translated, state))
        self.assertEqual(translator.calls, 0)
        changed = source.replace('Second paragraph.', 'Changed paragraph.')
        result, updated = render(changed, version='13.x', locale='ko', framework='php',
                                 document='routing.md', translator=translator,
                                 previous_source=source, previous_output=translated, state=state)
        self.assertEqual(updated['units'][0]['id'], state['units'][0]['id'])
        self.assertTrue(all('identity' not in unit for unit in updated['units']))
        self.assertIn('Changed paragraph.', result)

    def test_policy_upgrade_preserves_validated_reuse_for_escaped_comments(self):
        from content_sync.collections import build_collection
        source = '# Guide\n\n> [!NOTE]\n> Preserve `<!-- comment -->` in the view.\n'
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload = json.loads(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({key: value.replace('Guide', 'ガイド').replace('Preserve', '保持')
                                     for key, value in payload['fields'].items()}, ensure_ascii=False))
        translator.adapter = adapter
        output, state = render(source, version='0.x', locale='ja', framework='go',
                               document='guide.md', translator=translator)
        state['policy'] = POLICY - 1
        state['units'][-1]['reusable'] = False
        self.assertNotIn('reusable', map_existing(source, output, version='0.x')['units'][-1])
        translator = self.translator()
        result, upgraded = render(source, version='0.x', locale='ja', framework='go', document='guide.md',
                                  translator=translator, previous_source=source, previous_output=output, state=state)
        self.assertEqual(result, output)
        self.assertEqual(translator.calls, 0)
        self.assertNotIn('reusable', upgraded['units'][-1])
        target = Target('docs.go', 'documents', versions=('0.x',))
        snapshot = Snapshot(target.id, '0.x', 'one', {
            'documentation.md': b'- [Guide](guide.md)\n', 'guide.md': source.encode(),
        }, [], {'complete': True})
        for name, raw in snapshot.files.items():
            self.write(target.source_path('0.x', name), raw)
        for locale in ('ko', 'ja'):
            self.write(target.locale_path('0.x', 'guide.md', locale), output.encode())
        self.write('content/state/docs.go/0.x.json', json.dumps({'files': {'guide.md': {
            'source_hash': state['source_hash'], 'locales': {'ko': state, 'ja': state},
        }}}).encode())
        files, _ = build_collection(snapshot, target, Reader(self.root), translator)
        upgraded = json.loads(files['content/state/docs.go/0.x.json'])
        for locale in ('ko', 'ja'):
            self.assertNotIn('reusable', upgraded['files']['guide.md']['locales'][locale]['units'][-1])

    def test_annotations_after_lists_belong_to_the_following_paragraph(self):
        source = '# Events\n\n- `Created`\n- `Deleted`\n\nListen to these events.\n'
        output = '# Events\n\n- `Created`\n- `Deleted`\n\n<!-- Listen to these events. -->\n이 이벤트를 수신합니다.\n'
        state = map_existing(source, output, version='13.x')
        self.assertIn('<!-- Listen to these events. -->', output[state['units'][-1]['start']:])
        translator = self.translator()
        actual, _ = render(source, version='13.x', locale='ko', framework='php', document='events.md',
                           translator=translator, previous_source=source, previous_output=output, state=state)
        self.assertEqual(actual, output)
        self.assertEqual(translator.calls, 0)

    def test_legacy_quote_comments_and_alias_anchors_preserve_exact_bytes(self):
        source = '<a name="guide"></a>\n# Guide\n\n> [!NOTE]\nRead the guide.\n'
        output = ('<a name="guide"></a>\n<a id="guides" data-translation-alias="true"></a>\n'
                  '<!-- # Guide -->\n# Guide\n\n> [!NOTE]\n> <!-- Read the guide. -->\n> 가이드를 읽으세요.\n')
        state = map_existing(source, output, version='13.x')
        self.assertEqual(''.join(output[u['start']:u['end']] for u in state['units']), output)

    def test_new_annotation_handles_literal_comment_delimiters(self):
        source = '# Comments\n\nUse `<!-- comment -->` in HTML.\n'
        result, _ = render(source, version='13.x', locale='ko', framework='php', document='comments.md',
                           translator=self.translator())
        self.assertIn('`<!-- comment -->`', result)
        self.assertEqual(signature(source), signature(without_annotations(result, source)))
        map_existing(source, result, version='13.x')

    def test_small_paragraphs_share_a_request_and_keep_separate_annotations(self):
        source = '# Guide\n\nFirst paragraph.\n\nSecond paragraph.\n\nThird paragraph.\n'
        translator = self.translator()
        result, state = render(source, version='13.x', locale='ko', framework='php', document='guide.md',
                               translator=translator)
        self.assertEqual(translator.calls, 1)
        for word in ('First', 'Second', 'Third'):
            self.assertIn(f'<!-- {word} paragraph. -->', result)
        self.assertEqual(len(state['units']), 4)

    def test_legacy_paragraph_expanded_as_a_list_has_a_bounded_range(self):
        source = '# Guide\n\nUse A and B.\n\nContinue here.\n'
        output = '# Guide\n\n<!-- Use A and B. -->\n다음을 사용하세요:\n- A\n- B\n\n<!-- Continue here. -->\n여기서 계속하세요.\n'
        state = map_existing(source, output, version='13.x')
        first, second = state['units'][1:]
        self.assertNotIn('reusable', first)
        self.assertIn('- B', output[first['start']:first['end']])
        self.assertNotIn('Continue here', output[first['start']:first['end']])
        self.assertEqual(first['end'], second['start'])

    def test_legacy_presentation_changes_do_not_rewrite_existing_bytes(self):
        source = '# Guide\n\n<style>p {color:red}</style>\n\n## Details {.method}\n\n<img src="image.png">\n\n    value();\n'
        output = ('---\nslug: /\n---\n\n<!-- # Guide -->\n# Guide\n\n<!-- ## Details -->\n## Details\n\n'
                  '<!-- <img src="image.png"/> -->\n<img src="image.png" alt="예제" />\n\n```\n\nvalue();\n```\n')
        state = map_existing(source, output, version='13.x')
        translator = self.translator()
        actual, _ = render(source, version='13.x', locale='ko', framework='php', document='guide.md',
                           translator=translator, previous_source=source, previous_output=output, state=state)
        self.assertEqual(actual, output)
        self.assertEqual(translator.calls, 0)

    def test_source_comments_inside_code_do_not_create_translation_boundaries(self):
        source = '# Guide\n\nRepeat.\n\n```html\n<p>Example</p>\n<!-- Repeat. -->\n```\n'
        output = '# Guide\n\n<!-- Repeat. -->\n반복합니다.\n\n```html\n<p>Example</p>\n<!-- Repeat. -->\n```\n'
        state = map_existing(source, output, version='13.x')
        self.assertEqual(len(state['units']), 3)

    def test_identical_paragraph_occurrences_are_not_merged(self):
        source = '# Guide\n\nRepeat.\n\nRepeat.\n'
        output = '# Guide\n\n<!-- Repeat. -->\n반복합니다.\n\n<!-- Repeat. -->\n다시 반복합니다.\n'
        state = map_existing(source, output, version='13.x')
        self.assertEqual(len(state['units']), 3)
        self.assertNotEqual(state['units'][1]['id'], state['units'][2]['id'])
        translator = self.translator()
        result, updated = render(source + '\n## More\n', version='13.x', locale='ko', framework='php',
                                 document='guide.md', translator=translator,
                                 previous_source=source, previous_output=output, state=state)
        self.assertEqual(translator.calls, 0)
        self.assertTrue(result.startswith(output))
        self.assertEqual([u['id'] for u in updated['units'][:3]], [u['id'] for u in state['units']])

    def test_reordered_repetitions_follow_their_original_neighbors(self):
        first = 'First.\n\nRepeat.\n\nEnd.\n'
        second = 'Second.\n\nRepeat.\n\nEnd.\n'
        source = '# Guide\n\n' + first + '\n' + second
        output = ('# Guide\n\nFirst.\n\n<!-- Repeat. -->\n첫 번째.\n\nEnd.\n\n'
                  'Second.\n\n<!-- Repeat. -->\n두 번째.\n\nEnd.\n')
        translator = self.translator()
        changed = '# Guide\n\n' + second + '\n' + first
        result, _ = render(changed, version='13.x', locale='ko', framework='php', document='guide.md',
                           translator=translator, previous_source=source, previous_output=output)
        self.assertEqual(translator.calls, 0)
        self.assertEqual(without_annotations(result, changed), changed.replace('Repeat.', '두 번째.', 1)
                         .replace('Repeat.', '첫 번째.'))

    def test_added_repetition_does_not_overwrite_the_existing_translation_or_id(self):
        source = '# Guide\n\nBefore.\n\nRepeat.\n\nAfter.\n'
        output = source.replace('Repeat.', '<!-- Repeat. -->\n기존 번역.')
        changed = source.replace('Before.', 'New.\n\nRepeat.\n\nBefore.')
        translator = self.translator()
        result, state = render(changed, version='13.x', locale='ko', framework='php', document='guide.md',
                               translator=translator, previous_source=source, previous_output=output)
        self.assertIn('번역 Repeat.', result)
        self.assertTrue(result.endswith(output.split('Before.')[1]))
        self.assertEqual(len({u['id'] for u in state['units']}), len(state['units']))

    def test_missing_original_paragraph_is_not_accepted_as_migration(self):
        source = '# Guide\n\nFirst.\n\nSecond.\n'
        output = '# Guide\n\n<!-- First. -->\n첫 번째입니다.\n'
        with self.assertRaises(SyncError):
            map_existing(source, output, version='13.x')

    def test_unannotated_quote_is_reused_even_with_legacy_flag_and_new_heading(self):
        source = '# Guide\n\n> [!WARNING]\n> Keep this condition.\n'
        output = '# Guide\n\n> [!WARNING]\n> 이 조건을 유지하세요.\n'
        state = map_existing(source, output, version='13.x')
        self.assertNotIn('reusable', state['units'][-1])
        state['units'][-1]['reusable'] = False
        translator = self.translator()
        result, updated = render(source.replace('Guide', 'Tips'), version='13.x', locale='ko', framework='php',
                                 document='guide.md', translator=translator,
                                 previous_source=source, previous_output=output, state=state)
        self.assertEqual(translator.calls, 0)
        self.assertTrue(result.endswith('> [!WARNING]\n> 이 조건을 유지하세요.\n'))
        self.assertNotIn('reusable', updated['units'][-1])

    def test_neighbor_change_reuses_legacy_translation_and_checks_its_hash(self):
        source = '# Guide\n\n> Read this.\n\nOld text.\n'
        output = '# Guide\n\n> 읽어 보세요.\n\n<!-- Old text. -->\n기존 설명입니다.\n'
        state = map_existing(source, output, version='13.x')
        state['units'][1]['reusable'] = False
        def update():
            return render(source.replace('Old', 'New'), version='13.x', locale='ko', framework='php',
                          document='guide.md', translator=self.translator(),
                          previous_source=source, previous_output=output, state=state)
        result, updated = update()
        self.assertIn('> 읽어 보세요.', result)
        self.assertIn('번역 New text.', result)
        self.assertNotEqual(updated['units'][1]['input'], state['units'][1]['input'])
        state['units'][1]['output_hash'] = 'invalid'
        with self.assertRaises(SyncError) as caught:
            update()
        self.assertEqual(caught.exception.code, 'state_mismatch')

    def test_update_keeps_existing_route_metadata_and_anchor_aliases(self):
        previous = '# Guide\n\n<a name="details"></a>\n## Details\n\nOld text.\n'
        output = ('---\nslug: /\n---\n\n<!-- # Guide -->\n# Guide\n\n<a name="details"></a>\n'
                  '<a id="old-details" data-translation-alias="true"></a>\n<!-- ## Details -->\n## Details\n\n'
                  '<!-- Old text. -->\n기존 설명입니다.\n')
        source = previous.replace('# Guide', '# New Guide').replace('Old text.', 'New text.')
        result, _ = render(source, version='13.x', locale='ko', framework='php', document='guide.md',
                           translator=self.translator(), previous_source=previous, previous_output=output)
        self.assertTrue(result.startswith('---\nslug: /\n---\n'))
        self.assertIn('<a id="old-details" data-translation-alias="true"></a>', result)

    def test_new_markdown_preserves_code_links_anchors_and_cache(self):
        source = '# Routing\n\n<a name="one"></a>\nA route returns `true` from [the route](routing.md).\n\n```php\nreturn true;\n```\n'
        translator = self.translator()
        result, state = render(source, version='13.x', locale='ko', framework='php', document='routing.md', translator=translator)
        self.assertIn('return true;', result)
        self.assertIn('<a name="one"></a>', result)
        self.assertIn('[the route](routing.md)', result)
        calls = translator.calls
        result2, _ = render(source, version='13.x', locale='ko', framework='php', document='routing.md', translator=translator)
        self.assertEqual(result, result2)
        self.assertEqual(translator.calls, calls)

    def test_source_errors_warn_without_rewriting_or_blocking_candidates(self):
        target = Target('docs.php', 'documents', versions=('master',))
        source = (b'# A\n\nRead [missing](missing.md), [old](old) and ![image](missing.png).\n\n'
                  b'```md\n[example](code-only.md)\n```\n')
        snapshot = Snapshot(target.id, 'master', 'one', {
            'documentation.md': (b'- ## Basics\n    - [A](/docs/{{version}}/a)\n'
                                 b'    - [Missing](/docs/{{version}}/missing)\n'
                                 b'- [API Documentation](https://api.laravel.com/docs/master)\n'),
            'a.md': source,
        }, [], {'complete': True})
        with redirect_stderr(io.StringIO()):
            plan = run_units([(target, 'master')], root=self.root, cache=self.cache, translator=self.translator(),
                             source_loader=lambda *_: snapshot, mode='plan')
            report = run_units([(target, 'master')], root=self.root, cache=self.cache, translator=self.translator(),
                               source_loader=lambda *_: snapshot)
        self.assertEqual(plan['exit_code'], 0)
        self.assertEqual(plan['candidates'], [])
        self.assertEqual(plan['cli_calls'], 0)
        self.assertEqual(report['exit_code'], 0)
        self.assertEqual(report['units'][0]['status'], 'ready')
        warnings = report['units'][0]['warnings']
        self.assertEqual(warnings, plan['units'][0]['warnings'])
        self.assertEqual(len(warnings), 4)
        self.assertTrue(all(w['code'] == 'source_reference' for w in warnings))
        self.assertNotIn('code-only', json.dumps(warnings))
        apply_candidates(self.root, report['candidates'], {target.id: target})
        self.assertEqual((self.root / target.source_path('master', 'a.md')).read_bytes(), source)
        for locale in ('ko', 'ja'):
            result = (self.root / target.locale_path('master', 'a.md', locale)).read_text()
            for literal in ('[missing](missing.md)', '[old](old)', '![image](missing.png)'):
                self.assertIn(literal, result)
            self.assertFalse((self.root / target.locale_path('master', 'missing.md', locale)).exists())
        sidebar = json.loads((self.root / target.sidebar_path('master')).read_text())['tutorialSidebar']
        self.assertEqual(sidebar[0]['items'][0]['type'], 'doc')
        self.assertEqual(sidebar[0]['items'][1]['href'], '/docs/master/missing')
        self.assertEqual(sidebar[0]['items'][1]['type'], 'link')
        self.assertEqual(sidebar[1]['href'], 'https://api.laravel.com/docs/master/')
        translator = self.translator()
        with redirect_stderr(io.StringIO()):
            repeated = run_units([(target, 'master')], root=self.root, cache=self.cache, translator=translator,
                                 source_loader=lambda *_: snapshot)
        self.assertEqual(repeated['units'][0]['status'], 'unchanged')
        self.assertEqual(repeated['units'][0]['warnings'], warnings)
        self.assertEqual(repeated['candidates'], [])
        self.assertEqual(translator.calls, 0)

    def test_translation_damage_still_fails_when_source_has_warnings(self):
        target = Target('docs.go', 'documents', versions=('0.x',))
        snapshot = Snapshot(target.id, '0.x', 'one', {
            'documentation.md': b'- ## Basics\n    - [A](a.md)\n',
            'a.md': b'# A\n\nRead [missing](missing.md).\n',
        }, [], {'complete': True})
        translator = self.translator()
        translator.adapter = lambda *_: Reply('{"text":"링크를 삭제한 번역"}')
        with redirect_stderr(io.StringIO()):
            report = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=translator,
                               source_loader=lambda *_: snapshot)
        self.assertEqual(report['exit_code'], 1)
        self.assertEqual(report['units'][0]['status'], 'failed')
        self.assertEqual(len(report['units'][0]['warnings']), 1)
        self.assertEqual(report['candidates'], [])
        self.assertEqual(list(self.root.iterdir()), [])

    def test_original_broken_anchors_warn_and_keep_the_original_target(self):
        target = Target('docs.php', 'documents', versions=('13.x',))
        source = (b'# A\n\n<a name="tools"></a>\n## Tools\n\n'
                  b'See [tools](#tools) and [old tools](a#tool-input-schemas).\n\n'
                  b'```html\n<a name="tool-input-schemas"></a>\n```\n')
        snapshot = Snapshot(target.id, '13.x', 'one', {
            'documentation.md': b'- ## Basics\n    - [A](/docs/{{version}}/a)\n',
            'a.md': source,
        }, [], {'complete': True})
        with redirect_stderr(io.StringIO()):
            report = run_units([(target, '13.x')], root=self.root, cache=self.cache, translator=self.translator(),
                               source_loader=lambda *_: snapshot)
        self.assertEqual(report['exit_code'], 0)
        warnings = report['units'][0]['warnings']
        self.assertEqual(len(warnings), 1)
        self.assertEqual(warnings[0]['code'], 'source_anchor')
        apply_candidates(self.root, report['candidates'], {target.id: target})
        for locale in ('ko', 'ja'):
            result = (self.root / target.locale_path('13.x', 'a.md', locale)).read_text()
            self.assertIn('[old tools](a#tool-input-schemas)', result)

    def test_source_anchor_check_does_not_guess_generated_heading_ids(self):
        files = {'a.md': b'# A\n\n## Generated\n\n[Heading](#generated)\n'}
        self.assertEqual(source_warnings(files, 'php', '13.x'), [])

    def test_source_warning_is_one_escaped_actions_annotation(self):
        output = io.StringIO()
        unit = {'target': 'docs.php', 'version': '13.x', 'warnings': [{
            'file': 'a.md', 'line': 3, 'code': 'source_reference',
            'message': 'missing%20path\r\n::error::source text',
        }]}
        with patch.dict(os.environ, {'GITHUB_ACTIONS': 'true'}), redirect_stdout(output):
            emit_source_warnings(unit)
        lines = output.getvalue().splitlines()
        self.assertEqual(len(lines), 1)
        self.assertTrue(lines[0].startswith('::warning title=원문 오류::'))
        self.assertIn('docs.php/13.x/a.md:3', lines[0])
        self.assertIn('missing%2520path%0D%0A::error::source text', lines[0])

    def test_manual_edit_and_source_change_conflict(self):
        source = '# Routing\n\nA route.\n'
        translator = self.translator()
        result, state = render(source, version='13.x', locale='ko', framework='php', document='routing.md', translator=translator)
        with self.assertRaisesRegex(SyncError, '함께 변경'):
            render(source + '\nNew text.\n', version='13.x', locale='ko', framework='php', document='routing.md',
                   translator=translator, previous_source=source, previous_output=result + '\n수동 수정\n', state=state)

    def test_reference_definitions_and_multiline_code_survive_translation(self):
        source = '# Links\n\nSee [guide][docs] and `multi\nline` values.\n\n[docs]: https://example.com/docs\n  "Guide title"\n'
        result, _ = render(source, version='13.x', locale='ko', framework='php', document='links.md', translator=self.translator())
        for literal in ['[guide][docs]', '`multi\nline`', '[docs]: https://example.com/docs\n  "Guide title"']:
            self.assertIn(literal, result)
        self.assertEqual(signature(source), signature(without_annotations(result, source)))

    def test_code_link_with_brackets_does_not_protect_following_prose(self):
        source = ('Use [`#[job]`](queues.md#job-options), such as `queue = "slack"` and `tries = 3`. '
                  'Keep the old path with `name = ".."`.')
        masked, protected = protect(source)
        self.assertEqual(protected, ['[`#[job]`](queues.md#job-options)', '`queue = "slack"`',
                                     '`tries = 3`', '`name = ".."`'])
        self.assertIn('Keep the old path with', masked)
        translator = self.translator()
        def adapter(config, prompt, timeout):
            payload, _ = json.JSONDecoder().raw_decode(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({key: value.replace('Use', '사용').replace('such as', '예를 들어')
                                    .replace('Keep the old path with', '기존 경로 유지')
                                    for key, value in payload['fields'].items()}, ensure_ascii=False))
        translator.adapter = adapter
        result, _ = render(source, version='main', locale='ko', framework='rust',
                           document='slack.md', translator=translator)
        self.assertEqual(signature(source), signature(without_annotations(result, source)))
        self.assertIn('기존 경로 유지', without_annotations(result, source))

    def test_html_code_entities_remain_part_of_structure(self):
        source = '<table><tr><td><code>&amp;&#60;</code></td><td>Text</td></tr></table>'
        self.assertNotEqual(signature(source), signature(source.replace('&amp;', '&lt;')))
        self.assertNotEqual(signature(source), signature(source.replace('&#60;', '&#62;')))
        self.assertEqual(signature(source), signature(source.replace('Text', '설명')))

    def test_failed_event_fetch_only_expires_published_known_end_dates(self):
        target = Target('home.events', 'events')
        previous = [{'id': 'expired', 'endDate': '2026-12-02'}, {'id': 'active', 'endDate': '2026-12-04'}]
        rows = [{'id': identifier, 'title': identifier} for identifier in ['expired', 'active', 'unknown']]
        self.write('content/sources/records/home.events.json', json.dumps(previous).encode())
        for locale in ('ko', 'ja'):
            self.write(f'src/generated/{locale}/events.json', json.dumps(rows).encode())
        translator = self.translator()
        with patch('content_sync.runner.collect', side_effect=SyncError('source_http', 'HTTP 503')):
            report = run_units([(target, None)], root=self.root, cache=self.cache, translator=translator,
                               now=datetime(2026, 12, 4, tzinfo=timezone.utc))
        self.assertEqual(report['exit_code'], 1)
        self.assertTrue(report['units'][0]['expiration_only'])
        self.assertEqual(translator.calls, 0)
        self.assertEqual(len(report['candidates']), 1)
        self.assertEqual(set(report['candidates'][0]['files']), {'src/generated/ko/events.json', 'src/generated/ja/events.json'})
        apply_candidates(self.root, report['candidates'], {target.id: target})
        for locale in ('ko', 'ja'):
            self.assertEqual([row['id'] for row in json.loads((self.root / f'src/generated/{locale}/events.json').read_text())], ['active', 'unknown'])
        self.assertFalse((self.root / 'content/state/home.events.json').exists())

    def test_manual_correction_is_adopted_without_translation(self):
        source = '# Routing\n\nA route returns `true`.\n'
        translator = self.translator()
        result, state = render(source, version='13.x', locale='ko', framework='php', document='routing.md', translator=translator)
        edited = result.replace('번역 A route returns', '수동 교정 결과는')
        calls = translator.calls
        actual, new_state = render(source, version='13.x', locale='ko', framework='php', document='routing.md', translator=translator,
                                  previous_source=source, previous_output=edited, state=state)
        self.assertEqual(actual, edited)
        self.assertEqual(translator.calls, calls)
        self.assertEqual([u['id'] for u in state['units']], [u['id'] for u in new_state['units']])

    def test_candidate_checks_all_inputs_before_any_write(self):
        target = Target('home.articles', 'articles')
        reader = Reader(self.root)
        files = {'src/generated/ko/articles.json': b'[]\n', 'src/generated/ja/articles.json': b'[]\n'}
        prepared = candidate(reader, target, None, files)
        self.write('src/generated/ja/articles.json', b'changed')
        with self.assertRaises(SyncError):
            apply_candidates(self.root, [prepared], {target.id: target})
        self.assertFalse((self.root / 'src/generated/ko/articles.json').exists())
    def test_candidate_rejects_path_and_hash_tampering(self):
        target = Target('home.articles', 'articles')
        for path in ['../outside', '.github/workflows/evil.yml']:
            with self.assertRaises(SyncError):
                candidate(Reader(self.root), target, None, {path: b'bad'})
        prepared = candidate(Reader(self.root), target, None, {'src/generated/ko/articles.json': b'[]'})
        prepared['files']['src/generated/ko/articles.json']['hash'] = 'bad'
        with self.assertRaises(SyncError):
            apply_candidates(self.root, [prepared], {target.id: target})

    def test_record_reordering_and_date_only_change_reuses_translation(self):
        target = Target('home.articles', 'articles')
        rows = [{'id': 'opaque', 'title': 'New feature', 'author': 'Author', 'url': 'https://laravel.com/blog/one', 'publishedAt': '2026-12-01T00:00:00+00:00'}]
        snapshot = Snapshot(target.id, None, 'one', {}, rows, {'complete': True})
        translator = self.translator()
        now = datetime(2026, 12, 4, tzinfo=timezone.utc)
        first = build_records(snapshot, target, Reader(self.root), translator, now)
        for path, data in first.items():
            self.write(path, data)
        calls = translator.calls
        rows[0]['url'] = 'https://laravel.com/blog/renamed'
        second = build_records(snapshot, target, Reader(self.root), translator, now)
        self.assertEqual(translator.calls, calls)
        self.assertEqual(json.loads(second['src/generated/ko/articles.json'])[0]['url'], rows[0]['url'])

    def test_record_manual_correction_keeps_source_numbers(self):
        target = Target('home.articles', 'articles')
        rows = [{'id': 'one', 'title': 'Release 2026', 'author': 'Author', 'url': 'https://laravel.com/blog/one',
                 'publishedAt': '2026-12-01T00:00:00+00:00'}]
        snapshot = Snapshot(target.id, None, 'one', {}, rows, {'complete': True})
        translator = self.translator()
        now = datetime(2026, 12, 4, tzinfo=timezone.utc)
        for path, data in build_records(snapshot, target, Reader(self.root), translator, now).items():
            self.write(path, data)
        path = self.root / 'src/generated/ko/articles.json'
        edited = json.loads(path.read_text());edited[0]['title'] = '출시 안내'
        path.write_text(json.dumps(edited))
        calls = translator.calls
        with self.assertRaises(SyncError):
            build_records(snapshot, target, Reader(self.root), translator, now)
        self.assertEqual(translator.calls, calls)
        self.assertEqual(json.loads(path.read_text())[0]['title'], '출시 안내')

    def test_failed_locale_resumes_fixed_snapshot_then_no_change_run(self):
        from content_sync.provider import ProviderError
        target = Target('home.articles', 'articles')
        snapshot = Snapshot(target.id, None, 'revision1', {}, [{'id': '1', 'title': 'Engineer', 'author': 'Author', 'publishedAt': '2026-12-01T00:00:00+00:00', 'url': 'https://laravel.com/blog/one'}], {'complete': True})
        first = self.translator()
        original = first.adapter
        def fail_japanese(config, prompt, timeout):
            if '"locale": "ja"' in prompt:
                raise ProviderError('http_401')
            return original(config, prompt, timeout)
        first.adapter = fail_japanese
        failed = run_units([(target, None)], root=self.root, cache=self.cache, translator=first, source_loader=lambda *_: snapshot)
        self.assertEqual(failed['exit_code'], 1)
        self.assertEqual(failed['candidates'], [])
        second = self.translator()
        resumed = run_units([(target, None)], root=self.root, cache=self.cache, translator=second,
                            source_loader=lambda *_: self.fail('fixed snapshot must resume'))
        self.assertEqual(resumed['exit_code'], 0)
        self.assertTrue(resumed['units'][0]['resume'])
        self.assertEqual(second.reused, 1)
        self.assertEqual(second.calls, 1)
        apply_candidates(self.root, resumed['candidates'], {target.id: target})
        third = self.translator()
        unchanged = run_units([(target, None)], root=self.root, cache=self.cache, translator=third, source_loader=lambda *_: snapshot)
        self.assertEqual(unchanged['units'][0]['status'], 'unchanged')
        self.assertEqual(third.calls, 0)

    def test_corrupt_snapshot_is_rejected(self):
        from content_sync.publication import save_snapshot, load_snapshot
        path = self.cache / 'snapshot.json'
        snapshot = Snapshot('home.articles', None, 'one', {}, [{'id': '1'}], {'complete': True})
        save_snapshot(path, snapshot)
        saved = json.loads(path.read_text())
        saved['payload']['records'][0]['id'] = 'changed'
        path.write_text(json.dumps(saved))
        with self.assertRaises(SyncError):
            load_snapshot(path)

    def test_single_document_checks_other_changes_before_calling(self):
        from content_sync.collections import build_collection
        target = Target('docs.go', 'documents', versions=('0.x',))
        snapshot = Snapshot(target.id, '0.x', 'one', {'documentation.md': b'- ## Basics\n    - [A](a.md)\n    - [B](b.md)\n', 'a.md': b'# A\n\nA document.\n', 'b.md': b'# B\n\nAnother document.\n'}, [], {'complete': True})
        translator = self.translator()
        with self.assertRaises(SyncError):
            build_collection(snapshot, target, Reader(self.root), translator, document='a.md')
        self.assertEqual(translator.calls, 0)

    def test_partial_failure_keeps_other_units_and_snapshot(self):
        targets = [Target('home.events', 'events'), Target('home.articles', 'articles')]
        def source(target, version):
            if target.kind == 'events':
                raise SyncError('source_http', 'failed')
            return Snapshot(target.id, version, 'r1', {}, [{'id': '1', 'title': 'New release', 'url': 'https://laravel.com/blog/one', 'author': 'Author', 'publishedAt': '2026-12-01T00:00:00+00:00'}], {'complete': True})
        report = run_units([(target, None) for target in targets], root=self.root, cache=self.cache,
                     translator=self.translator(), source_loader=source, now=datetime(2026, 12, 4, tzinfo=timezone.utc))
        self.assertEqual([unit['status'] for unit in report['units']], ['failed', 'ready'])
        self.assertEqual(report['exit_code'], 1)
        self.assertEqual((report['api_calls'], report['cli_calls']), (0, 2))
        self.assertEqual(len(report['candidates']), 1)
        self.assertEqual(list(self.root.iterdir()), [])


if __name__ == '__main__':
    unittest.main()
