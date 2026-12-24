import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from content_sync.common import SyncError, fingerprint
from content_sync.provider import ProviderConfig, ProviderError, Reply, Translator
from content_sync.publication import apply_candidates, load_snapshot, save_snapshot, validate_report
from content_sync.runner import main, run_units
from content_sync.sources import Snapshot
from content_sync.targets import Target


class StageTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ, {'CONTENT_SYNC_ENV': 'local', 'OPENAI_MODEL': ''})
        environment.start()
        self.addCleanup(environment.stop)
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name) / 'repo'
        self.root.mkdir()
        self.cache = Path(temporary.name) / 'cache'
        self.target = Target('home.articles', 'articles')
        self.snapshot = Snapshot(self.target.id, None, 'one', {}, [
            {'id': '1', 'title': 'Engineer', 'author': 'Author', 'publishedAt': '2026-12-01T00:00:00+00:00',
             'url': 'https://laravel.com/blog/one'},
        ], {'complete': True, 'base_snapshot_hash': None})
        self.pending = self.cache / 'snapshots' / f'{fingerprint(self.target.key())}.json'

    def translator(self):
        def adapter(config, prompt, timeout):
            payload, _ = json.JSONDecoder().raw_decode(next(line for line in reversed(prompt.splitlines()) if line.startswith('{')))
            return Reply(json.dumps({key: ('번역 ' if payload['locale'] == 'ko' else '翻訳 ') + value
                                     for key, value in payload['fields'].items()}, ensure_ascii=False))
        return Translator(ProviderConfig('cli', 'test'), cache=self.cache / 'translations', adapter=adapter)

    def run_stage(self, mode, translator=None):
        return run_units([(self.target, None)], root=self.root, cache=self.cache,
                         translator=translator or self.translator(), mode=mode)

    def test_plan_detects_homepage_turnover_without_feed_changes(self):
        for kind in ('events', 'articles'):
            with self.subTest(kind=kind):
                target = Target(f'home.{kind}', kind)
                dates = [f'2026-12-0{day}' for day in range(1, 5)]
                rows = [{'id': day, 'title': 'AI', 'date': day, 'endDate': day, 'format': 'LIVE'}
                        if kind == 'events' else {'id': day, 'title': 'AI', 'url': f'https://example.org/{day}',
                                                  'publishedAt': day + 'T00:00:00Z'}
                        for day in dates]
                snapshot = Snapshot(target.id, None, 'one', {}, rows, {'complete': True})
                def stage(mode, day):
                    return run_units([(target, None)], root=self.root, cache=self.cache, mode=mode,
                                     translator=self.translator(), source_loader=lambda *_: snapshot,
                                     now=datetime(2026, 12, day, tzinfo=timezone.utc))
                start = 1 if kind == 'events' else 3
                first = stage('run', start)
                self.assertEqual(first['exit_code'], 0)
                apply_candidates(self.root, first['candidates'], {target.id: target})
                self.assertEqual(stage('plan', start)['units'][0]['plan']['unchanged'], 3)
                plan = stage('plan', start + 1)['units'][0]['plan']
                self.assertEqual(plan['added'], [dates[-1]])
                self.assertEqual(plan['deleted'], [dates[0]])
                self.assertEqual(plan['unchanged'], 2)
                self.assertEqual(plan['missing'], [])
                self.assertEqual(plan['manual'], [])

    def test_homepage_plan_reports_missing_and_manually_edited_locales(self):
        with patch('content_sync.runner.collect', return_value=self.snapshot):
            first = self.run_stage('run')
            apply_candidates(self.root, first['candidates'], {self.target.id: self.target})
            korean = self.root / 'src/generated/ko/articles.json'
            rows = json.loads(korean.read_text())
            rows[0]['title'] = '개발자'
            korean.write_text(json.dumps(rows))
            (self.root / 'src/generated/ja/articles.json').write_text('[]')

            plan = self.run_stage('plan')['units'][0]['plan']
            self.assertEqual(plan['missing'], ['ja/1'])
            self.assertEqual(plan['manual'], ['ko/1'])
            self.assertEqual(plan['unchanged'], 1)
            self.assertEqual(self.run_stage('run')['units'][0]['plan'], plan)

            korean.write_text('[]')
            plan = self.run_stage('plan')['units'][0]['plan']
            self.assertEqual(plan['missing'], ['ko/1', 'ja/1'])
            self.assertEqual(plan['added'], [])

    def test_manual_edit_during_translation_cannot_become_the_new_candidate_base(self):
        path = self.root / 'src/generated/ko/articles.json'
        path.parent.mkdir(parents=True)
        path.write_text('[]')
        translator = self.translator()
        adapter = translator.adapter
        def edit_while_translating(*args):
            path.write_text('[{"id":"manual"}]')
            return adapter(*args)
        translator.adapter = edit_while_translating
        report = run_units([(self.target, None)], root=self.root, cache=self.cache, translator=translator,
                           source_loader=lambda *_: self.snapshot, now=datetime(2026, 12, 4, tzinfo=timezone.utc))
        self.assertEqual(report['units'][0].get('code'), 'base_changed')
        self.assertEqual(report['candidates'], [])
        self.assertEqual(path.read_text(), '[{"id":"manual"}]')

    def test_single_document_rejects_other_deletions_before_translation(self):
        target = Target('docs.go', 'documents', versions=('0.x',))
        removed = self.root / target.legacy_source('0.x') / 'removed.md'
        removed.parent.mkdir(parents=True)
        removed.write_text('# Removed\n')
        snapshot = Snapshot(target.id, '0.x', 'one', {
            'documentation.md': b'- ## Basics\n    - [Guide](guide.md)\n',
            'guide.md': b'# Guide\n\nNew document.\n',
        }, [], {'complete': True})
        report = run_units([(target, '0.x')], root=self.root, cache=self.cache, translator=self.translator(),
                           document='guide.md', source_loader=lambda *_: snapshot)
        self.assertEqual(report['units'][0].get('code'), 'selection_incomplete')
        self.assertEqual(report['cli_calls'], 0)

    def test_sync_saves_new_source_without_changing_published_baseline(self):
        baseline = self.root / 'content/state/home.articles.json'
        baseline.parent.mkdir(parents=True)
        baseline.write_text('{"snapshot_hash":"published"}\n')
        translator = self.translator()
        translator.adapter = lambda *_: self.fail('sync must not translate')
        with patch('content_sync.runner.collect', return_value=self.snapshot) as collect:
            first = self.run_stage('sync', translator)
            self.snapshot.revision = 'two'
            self.snapshot.records[0]['title'] = 'Senior Engineer'
            second = self.run_stage('sync', translator)
        self.assertEqual(collect.call_count, 2)
        for report in (first, second):
            self.assertEqual(report['exit_code'], 0)
            self.assertEqual(report['units'][0]['status'], 'synced')
            self.assertEqual(report['candidates'], [])
            self.assertEqual((report['api_calls'], report['cli_calls']), (0, 0))
        self.assertEqual(load_snapshot(self.pending).revision, 'two')
        self.assertEqual(baseline.read_text(), '{"snapshot_hash":"published"}\n')
        self.assertEqual([p for p in self.root.rglob('*') if p.is_file()], [baseline])
        with self.assertRaises(SyncError):
            validate_report(second)

    def test_translate_uses_saved_snapshot_even_after_application_without_collecting(self):
        with patch('content_sync.runner.collect', return_value=self.snapshot):
            self.run_stage('sync')
        with patch('content_sync.runner.collect', side_effect=AssertionError('translate must not collect')):
            translated = self.run_stage('translate')
            self.assertEqual(translated['exit_code'], 0)
            self.assertEqual(translated['units'][0]['revision'], 'one')
            validate_report(translated)
            apply_candidates(self.root, translated['candidates'], {self.target.id: self.target})
            translator = self.translator()
            unchanged = self.run_stage('translate', translator)
        self.assertEqual(unchanged['units'][0]['status'], 'unchanged')
        self.assertEqual(unchanged['candidates'], [])
        self.assertEqual(translator.calls, 0)

    def test_published_newer_source_cannot_be_reverted_by_old_checkpoint(self):
        with patch('content_sync.runner.collect', return_value=self.snapshot):
            self.run_stage('sync')
        old = self.pending.read_bytes()
        self.snapshot.revision = 'two'
        self.snapshot.records[0]['title'] = 'Senior Engineer'
        with patch('content_sync.runner.collect', return_value=self.snapshot):
            self.run_stage('sync')
        newer = self.run_stage('translate')
        self.assertEqual(newer['exit_code'], 0)
        apply_candidates(self.root, newer['candidates'], {self.target.id: self.target})
        self.pending.write_bytes(old)
        with patch('content_sync.runner.collect', side_effect=AssertionError('translate must not collect')):
            stale = self.run_stage('translate')
        self.assertEqual(stale['units'][0].get('code'), 'stale_snapshot')
        self.assertEqual(stale['candidates'], [])
        self.assertEqual(stale['cli_calls'], 0)
        with patch('content_sync.runner.collect', return_value=self.snapshot) as collect:
            fresh = self.run_stage('run')
        collect.assert_called_once()
        self.assertEqual(fresh['units'][0]['revision'], 'two')
        self.assertEqual(fresh['units'][0]['status'], 'unchanged')

    def test_checkpoint_without_baseline_requires_sync_or_fresh_run(self):
        self.snapshot.evidence = {'complete': True}
        save_snapshot(self.pending, self.snapshot)
        with patch('content_sync.runner.collect', side_effect=AssertionError('translate must not collect')):
            report = self.run_stage('translate')
        self.assertEqual(report['units'][0]['code'], 'stale_snapshot')
        self.assertEqual(report['candidates'], [])
        self.assertEqual(report['cli_calls'], 0)
        with patch('content_sync.runner.collect', return_value=self.snapshot) as collect:
            report = self.run_stage('run')
        collect.assert_called_once()
        self.assertEqual(report['exit_code'], 0)
        self.assertIn('base_snapshot_hash', load_snapshot(self.pending).evidence)

    def test_missing_invalid_or_wrong_snapshot_never_falls_back_to_collection(self):
        for case, code in [('missing', 'missing_snapshot'), ('corrupt', 'invalid_checkpoint'),
                           ('target', 'snapshot_mismatch'), ('version', 'snapshot_mismatch'),
                           ('incomplete', 'snapshot_mismatch')]:
            with self.subTest(case=case):
                snapshot = Snapshot(self.target.id, None, 'one', {}, [], {'complete': True, 'base_snapshot_hash': None})
                if case == 'target':
                    snapshot.target = 'home.events'
                if case == 'version':
                    snapshot.version = 'main'
                if case == 'incomplete':
                    snapshot.evidence = {'complete': False}
                if case != 'missing':
                    save_snapshot(self.pending, snapshot)
                if case == 'corrupt':
                    payload = json.loads(self.pending.read_text())
                    payload['hash'] = 'bad'
                    self.pending.write_text(json.dumps(payload))
                with patch('content_sync.runner.collect', side_effect=AssertionError('must not collect')):
                    report = self.run_stage('translate')
                self.assertEqual(report['exit_code'], 1)
                self.assertEqual(report['units'][0]['code'], code)
                self.assertEqual(report['candidates'], [])
                self.assertEqual((report['api_calls'], report['cli_calls']), (0, 0))

    def test_failed_sync_keeps_last_saved_source_without_expiration_candidates(self):
        self.target = Target('home.events', 'events')
        snapshot = Snapshot(self.target.id, None, 'saved', {}, [], {'complete': True, 'base_snapshot_hash': None})
        pending = self.cache / 'snapshots' / f'{fingerprint(self.target.key())}.json'
        save_snapshot(pending, snapshot)
        before = pending.read_bytes()
        with patch('content_sync.runner.collect', side_effect=SyncError('source_http', 'HTTP 503')):
            report = self.run_stage('sync')
        self.assertEqual(report['exit_code'], 1)
        self.assertEqual(report['units'][0]['code'], 'source_http')
        self.assertEqual(report['candidates'], [])
        self.assertEqual(pending.read_bytes(), before)

    def test_deadline_expiration_remains_publishable_and_preserves_failure(self):
        self.target = Target('home.events', 'events')
        source = self.root / 'content/sources/records/home.events.json'
        source.parent.mkdir(parents=True)
        source.write_text('[{"id":"old","endDate":"2020-01-01"}]')
        for locale in ('ko', 'ja'):
            path = self.root / f'src/generated/{locale}/events.json'
            path.parent.mkdir(parents=True)
            path.write_text('[{"id":"old","title":"Old"}]')
        with patch('content_sync.runner.collect', side_effect=SyncError('deadline', 'collection deadline')):
            report = self.run_stage('run')
        self.assertEqual(report['units'][0]['status'], 'incomplete')
        self.assertEqual(report['exit_code'], 1)
        self.assertEqual(len(report['candidates']), 1)
        validate_report(report)
        with patch('content_sync.runner.collect', side_effect=SyncError('source_http', 'HTTP 503')), \
                patch('content_sync.runner.expire_published_events', side_effect=SyncError('invalid_state', 'bad events')):
            report = self.run_stage('run')
        self.assertEqual(report['units'][0]['code'], 'source_http')
        self.assertEqual(report['units'][0]['expiration_error'], 'bad events')

    def test_internal_error_keeps_target_and_traceback(self):
        log = io.StringIO()
        with patch('content_sync.runner.collect', side_effect=KeyError('missing-field')), redirect_stderr(log):
            report = self.run_stage('run')
        self.assertEqual(report['units'][0]['code'], 'internal_error')
        self.assertIn('missing-field', report['units'][0]['message'])
        self.assertIn('Traceback', log.getvalue())

    def test_translation_resumes_successful_locale_from_cache_without_resync(self):
        save_snapshot(self.pending, self.snapshot)
        first = self.translator()
        adapter = first.adapter
        def fail_japanese(config, prompt, timeout):
            if '"locale": "ja"' in prompt:
                raise ProviderError('http_401')
            return adapter(config, prompt, timeout)
        first.adapter = fail_japanese
        with patch('content_sync.runner.collect', side_effect=AssertionError('must not collect')):
            failed = self.run_stage('translate', first)
            resumed_translator = self.translator()
            resumed = self.run_stage('translate', resumed_translator)
        self.assertEqual(failed['exit_code'], 1)
        self.assertEqual(failed['candidates'], [])
        self.assertEqual(resumed['exit_code'], 0)
        self.assertEqual(resumed_translator.reused, 1)
        self.assertEqual(resumed_translator.calls, 1)

    def test_cli_sync_needs_no_model_or_api_permission_and_translate_requires_permission(self):
        arguments = ['--root', str(self.root), '--cache', str(self.cache),
                     '--target', self.target.id]
        with patch.dict(os.environ, {'CONTENT_SYNC_ENV': 'production'}), \
                redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), \
                patch('content_sync.runner.collect', return_value=self.snapshot), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=AssertionError('no API')):
            self.assertEqual(main(['sync', *arguments]), 0)
            self.assertEqual(main(['translate', *arguments, '--model', 'test']), 2)
        self.assertTrue(self.pending.is_file())

    def test_local_environment_uses_openai_model_without_api_keys(self):
        save_snapshot(self.pending, self.snapshot)
        with redirect_stdout(io.StringIO()), patch.dict(os.environ, {'OPENAI_MODEL': 'shared-model',
                'CONTENT_SYNC_ENV': '', 'OPENAI_API_KEY': '', 'ANTHROPIC_API_KEY': '', 'OPENROUTER_API_KEY': ''}), \
                patch('content_sync.runner.collect', side_effect=AssertionError('no collection')), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=AssertionError('no API')), \
                patch('content_sync.runner.CliAdapter.__call__', side_effect=self.translator().adapter) as cli:
            code = main(['translate', '--root', str(self.root), '--cache', str(self.cache),
                         '--target', self.target.id])
        self.assertEqual(code, 0)
        self.assertEqual([(call.args[0].name, call.args[0].model) for call in cli.call_args_list],
                         [('cli', 'shared-model')] * 2)
        report = json.loads((self.cache / 'report.json').read_text())
        self.assertEqual(report['mode'], 'translate')
        self.assertEqual(report['cli_calls'], 2)
        validate_report(report)
        self.assertEqual(len(report['candidates']), 1)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_api_chain_uses_provider_environment_models_and_reports_all_six_failures(self):
        import httpx
        from content_sync.provider import ApiAdapter
        save_snapshot(self.pending, self.snapshot)
        calls = []
        def handler(request):
            calls.append((request.url.host, json.loads(request.content)['model'],
                          request.headers.get('authorization') or request.headers.get('x-api-key')))
            return httpx.Response(503, json={'error': {'code': 'overloaded', 'message': 'Unavailable'}},
                                  headers={'request-id': f'request-{len(calls)}'})
        api = ApiAdapter(allow_api=True, transport=httpx.MockTransport(handler))
        self.addCleanup(api.close)
        env = {'CONTENT_SYNC_ENV': 'production',
               'OPENAI_MODEL': 'primary-env', 'ANTHROPIC_MODEL': 'fallback-env', 'OPENROUTER_MODEL': 'vendor/last-env',
               'OPENAI_API_KEY': 'fixture-openai-key', 'ANTHROPIC_API_KEY': 'fixture-anthropic-key',
               'OPENROUTER_API_KEY': 'fixture-openrouter-key'}
        output = io.StringIO()
        with patch.dict(os.environ, env), redirect_stdout(io.StringIO()), redirect_stderr(output), \
                patch('content_sync.runner.ApiAdapter', return_value=api) as factory, \
                patch('content_sync.runner.CliAdapter.__call__', side_effect=AssertionError('must use API')), \
                patch('content_sync.runner.Translator', side_effect=lambda *a, **kw: Translator(*a, sleep=lambda _: None, **kw)):
            factory.ENDPOINTS = ApiAdapter.ENDPOINTS
            code = main(['translate', '--root', str(self.root), '--cache', str(self.cache),
                         '--target', self.target.id, '--allow-api'])
        self.assertEqual(code, 1)
        self.assertEqual(calls, [('api.openai.com', 'primary-env', 'Bearer fixture-openai-key')] * 2
                         + [('api.anthropic.com', 'fallback-env', 'fixture-anthropic-key')] * 2
                         + [('openrouter.ai', 'vendor/last-env', 'Bearer fixture-openrouter-key')] * 2)
        report = json.loads((self.cache / 'report.json').read_text())
        self.assertEqual(report['api_calls'], 6)
        self.assertEqual(report['cli_calls'], 0)
        self.assertEqual(report['candidates'], [])
        self.assertEqual(report['units'][0]['status'], 'failed')
        self.assertEqual(report['units'][0]['code'], 'http_503')
        self.assertEqual(len(report['attempts']), 6)
        for event in report['attempts']:
            self.assertEqual(event['target'], 'home.articles')
            self.assertEqual(event['locale'], 'ko')
            self.assertEqual(event['id'], '1')
        self.assertEqual(output.getvalue().count('content-sync attempt '), 6)
        for key in ('OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'OPENROUTER_API_KEY'):
            self.assertNotIn(env[key], output.getvalue())
            self.assertNotIn(env[key], json.dumps(report))

    def test_api_configuration_is_checked_before_collection_or_translation(self):
        env = {'CONTENT_SYNC_ENV': 'production', 'OPENAI_MODEL': 'primary', 'ANTHROPIC_MODEL': 'backup',
               'OPENROUTER_MODEL': 'vendor/last', 'OPENAI_API_KEY': 'fixture-openai-key',
               'ANTHROPIC_API_KEY': 'fixture-anthropic-key', 'OPENROUTER_API_KEY': 'fixture-openrouter-key'}
        for missing in ('OPENAI_MODEL', 'ANTHROPIC_MODEL', 'OPENROUTER_MODEL'):
            with self.subTest(missing=missing), patch.dict(os.environ, {**env, missing: ''}), \
                    redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()) as error, \
                    patch('content_sync.runner.collect', side_effect=AssertionError('no collection')), \
                    patch('content_sync.runner.ApiAdapter.__call__', side_effect=AssertionError('no API')):
                self.assertEqual(main(['run', '--group', 'docs', '--allow-api']), 2)
                self.assertIn(missing, error.getvalue())

    def test_production_skips_unconfigured_apis_and_keeps_retry_order(self):
        configurations = [('openai', 'OPENAI'), ('claude', 'ANTHROPIC'), ('openrouter', 'OPENROUTER')]
        for enabled in (('openai',), ('claude',), ('openrouter',), ('openai', 'openrouter')):
            with self.subTest(enabled=enabled):
                cache = self.cache / '-'.join(enabled)
                save_snapshot(cache / 'snapshots' / self.pending.name, self.snapshot)
                env = {'CONTENT_SYNC_ENV': 'production'}
                for name, prefix in configurations:
                    env[f'{prefix}_API_KEY'] = 'fixture-key' if name in enabled else ' '
                    env[f'{prefix}_MODEL'] = f'{name}-model' if name in enabled else ''
                calls = []
                delegate = self.translator().adapter
                def adapter(config, prompt, timeout):
                    calls.append((config.name, config.model, config.reasoning))
                    if config.name != enabled[-1]:
                        raise ProviderError('http_503', retry=True, failover=True)
                    return delegate(config, prompt, timeout)
                with patch.dict(os.environ, env), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), \
                        patch('content_sync.runner.ApiAdapter.__call__', side_effect=adapter), \
                        patch('content_sync.runner.collect', side_effect=AssertionError('no collection')), \
                        patch('content_sync.runner.Translator', side_effect=lambda *a, **kw: Translator(*a, sleep=lambda _: None, **kw)):
                    code = main(['translate', '--root', str(self.root), '--cache', str(cache),
                                 '--target', self.target.id, '--allow-api'])
                self.assertEqual(code, 0)
                expected = [(name, f'{name}-model', 'low' if name == 'openrouter' else 'medium')
                            for name in enabled for _ in range(1 if name == enabled[-1] else 2)]
                self.assertEqual(calls, expected * 2)
                report = json.loads((cache / 'report.json').read_text())
                validate_report(report)
                self.assertEqual(report['api_calls'], len(expected) * 2)
                self.assertEqual(len(report['candidates']), 1)

    def test_production_without_any_api_key_fails_before_collection(self):
        env = {'CONTENT_SYNC_ENV': 'production', 'OPENAI_API_KEY': '',
               'ANTHROPIC_API_KEY': '', 'OPENROUTER_API_KEY': ''}
        with patch.dict(os.environ, env), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()) as error, \
                patch('content_sync.runner.collect', side_effect=AssertionError('no collection')), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=AssertionError('no API')):
            self.assertEqual(main(['run', '--group', 'docs', '--allow-api']), 2)
        self.assertEqual(json.loads(error.getvalue())['code'], 'missing_credentials')

    def test_model_override_changes_only_openai_in_production(self):
        save_snapshot(self.pending, self.snapshot)
        calls = []
        delegate = self.translator().adapter
        def adapter(config, prompt, timeout):
            calls.append((config.name, config.model))
            if config.name != 'openrouter':
                raise ProviderError('http_503', retry=True, failover=True)
            return delegate(config, prompt, timeout)
        with patch.dict(os.environ, {'CONTENT_SYNC_ENV': 'production',
                'OPENAI_MODEL': '', 'ANTHROPIC_MODEL': 'fallback-env', 'OPENROUTER_MODEL': 'vendor/env',
                'OPENAI_API_KEY': 'fixture-key', 'ANTHROPIC_API_KEY': 'fixture-key',
                'OPENROUTER_API_KEY': 'fixture-key'}), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=adapter), \
                patch('content_sync.runner.Translator', side_effect=lambda *a, **kw: Translator(*a, sleep=lambda _: None, **kw)):
            code = main(['translate', '--root', str(self.root), '--cache', str(self.cache),
                         '--target', self.target.id, '--model', 'primary-override', '--allow-api'])
        self.assertEqual(code, 0)
        self.assertEqual(calls, ([('openai', 'primary-override')] * 2 + [('claude', 'fallback-env')] * 2
                                + [('openrouter', 'vendor/env')]) * 2)

    def test_invalid_environment_fails_before_collection_or_translation(self):
        with patch.dict(os.environ, {'CONTENT_SYNC_ENV': 'invalid'}), \
                redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()) as error, \
                patch('content_sync.runner.collect', side_effect=AssertionError('no collection')), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=AssertionError('no API')):
            self.assertEqual(main(['run', '--group', 'docs', '--allow-api']), 2)
        self.assertIn('CONTENT_SYNC_ENV', error.getvalue())

    def test_translation_defaults_process_all_documents_and_reuse_cached_results(self):
        files = {f'guide-{i}.md': b'# Guide\n\nNew document.\n' for i in range(64)}
        files['documentation.md'] = b'- [Guide](guide-0.md)\n'
        snapshot = Snapshot('docs.go', '0.x', 'one', files, [], {'complete': True, 'base_snapshot_hash': None})
        save_snapshot(self.cache / 'snapshots' / f'{fingerprint("docs.go/0.x")}.json', snapshot)
        args = ['translate', '--root', str(self.root), '--cache', str(self.cache),
                '--target', 'docs.go', '--version', '0.x', '--allow-api']
        env = {'CONTENT_SYNC_ENV': 'production', 'OPENAI_MODEL': 'test', 'OPENAI_API_KEY': 'fixture-key',
               'ANTHROPIC_API_KEY': '', 'OPENROUTER_API_KEY': ''}
        with patch.dict(os.environ, env), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=self.translator().adapter) as api:
            self.assertEqual(main(args), 0)
            report = json.loads((self.cache / 'report.json').read_text())
            self.assertEqual(report['units'][0]['status'], 'ready')
            self.assertEqual(report['api_calls'], 128)
            self.assertGreater(report['budget_tokens'], 1_000_000)
            self.assertEqual(main([*args, '--max-calls', '0']), 0)
            self.assertEqual(api.call_count, 128)
            self.assertEqual(json.loads((self.cache / 'report.json').read_text())['reused_chunks'], 128)

    def test_explicit_call_limits_apply_per_unit_and_across_units(self):
        targets = [Target('docs.go', 'documents', versions=('0.x',)), Target('docs.rust', 'documents', versions=('0.x',))]
        files = {'documentation.md': b'- [Guide](guide.md)\n', 'guide.md': b'# Guide\n\nNew document.\n'}
        for total, expected in [(None, [1, 1]), (1, [1, 0]), (0, [0, 0])]:
            with self.subTest(total=total), redirect_stderr(io.StringIO()):
                translator = self.translator()
                translator.cache = self.cache / str(total)
                translator.max_calls = total
                report = run_units([(target, '0.x') for target in targets], root=self.root, cache=self.cache,
                                   translator=translator, max_unit_calls=1,
                                   source_loader=lambda t, v: Snapshot(t.id, v, 'one', files, [], {'complete': True}))
                self.assertEqual([unit['calls'] for unit in report['units']], expected)
                self.assertEqual([unit['code'] for unit in report['units']], ['budget_exhausted'] * 2)

    def test_cli_token_budget_prevents_provider_call(self):
        save_snapshot(self.pending, self.snapshot)
        with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), \
                patch('content_sync.runner.CliAdapter.__call__', side_effect=AssertionError('no provider call')):
            code = main(['translate', '--root', str(self.root), '--cache', str(self.cache),
                         '--target', self.target.id, '--model', 'test', '--max-tokens', '1'])
        self.assertEqual(code, 1)
        report = json.loads((self.cache / 'report.json').read_text())
        self.assertEqual(report['units'][0]['code'], 'budget_exhausted')
        self.assertEqual(report['cli_calls'], 0)
        self.assertEqual(report['candidates'], [])


if __name__ == '__main__':
    unittest.main()
