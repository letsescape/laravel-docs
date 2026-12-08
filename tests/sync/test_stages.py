import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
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
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name) / 'repo'
        self.root.mkdir()
        self.cache = Path(temporary.name) / 'cache'
        self.target = Target('home.jobs', 'jobs')
        self.snapshot = Snapshot(self.target.id, None, 'one', {}, [
            {'id': '1', 'title': 'Engineer', 'team': 'GTM', 'region': None,
             'url': 'https://laravel.workable.com/jobs/1'},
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

    def test_sync_saves_new_source_without_changing_published_baseline(self):
        baseline = self.root / 'content/state/home.jobs.json'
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
                    snapshot.target = 'home.articles'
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
                     '--target', self.target.id, '--provider', 'openai']
        with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()), \
                patch('content_sync.runner.collect', return_value=self.snapshot), \
                patch('content_sync.runner.ApiAdapter.__call__', side_effect=AssertionError('no API')):
            self.assertEqual(main(['sync', *arguments]), 0)
            self.assertEqual(main(['translate', *arguments, '--model', 'test']), 2)
        self.assertTrue(self.pending.is_file())

    def test_cli_translation_writes_a_publishable_report_without_collecting(self):
        save_snapshot(self.pending, self.snapshot)
        with redirect_stdout(io.StringIO()), \
                patch('content_sync.runner.collect', side_effect=AssertionError('no collection')), \
                patch('content_sync.runner.CliAdapter.__call__', side_effect=self.translator().adapter):
            code = main(['translate', '--root', str(self.root), '--cache', str(self.cache),
                         '--target', self.target.id, '--provider', 'cli', '--model', 'test'])
        self.assertEqual(code, 0)
        report = json.loads((self.cache / 'report.json').read_text())
        self.assertEqual(report['mode'], 'translate')
        self.assertEqual(report['cli_calls'], 2)
        validate_report(report)
        self.assertEqual(len(report['candidates']), 1)
        self.assertEqual(list(self.root.iterdir()), [])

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
