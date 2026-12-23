import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from content_sync.common import json_bytes
from content_sync.publication import Reader, candidate
from content_sync.runner import main
from content_sync.targets import Target


ROOT = Path(__file__).resolve().parents[2]


def workflow_script(filename, step):
    content = (ROOT / '.github/workflows' / filename).read_text().split(f'      - name: {step}\n', 1)[1]
    body = content.split('        run: |\n', 1)[1]
    lines = []
    for line in body.splitlines():
        if line and not line.startswith('          '):
            break
        lines.append(line[10:])
    return '\n'.join(lines)


class ApplyTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.base = Path(self.temporary.name)
        self.checkout = self.base / 'checkout'
        self.checkout.mkdir()
        self.env = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
        self.git('init', '-b', 'main')
        shutil.copytree(ROOT / 'content-sync/content_sync', self.checkout / 'content-sync/content_sync',
                        ignore=shutil.ignore_patterns('__pycache__'))
        shutil.copyfile(ROOT / 'content-sync/targets.toml', self.checkout / 'content-sync/targets.toml')
        shutil.copyfile(ROOT / 'content-sync/main.py', self.checkout / 'content-sync/main.py')
        shutil.copyfile(ROOT / 'content-sync/uv.lock', self.checkout / 'content-sync/uv.lock')
        shutil.copytree(ROOT / 'content-sync/prompts', self.checkout / 'content-sync/prompts')
        self.commit()
        self.report = self.base / 'report.json'

    def git(self, *args):
        return subprocess.run(['git', '-c', 'user.name=Test', '-c', 'user.email=test@example.com', *args],
                              cwd=self.checkout, env=self.env, capture_output=True, text=True, check=True).stdout.strip()

    def commit(self):
        self.git('add', '-A')
        self.git('commit', '-m', 'fixture')

    def prepare(self):
        from content_sync.publication import pipeline_hash
        target = Target('home.articles', 'articles')
        self.report.write_bytes(json_bytes({
            'schema': 1, 'mode': 'run', 'exit_code': 0, 'base_commit': self.git('rev-parse', 'HEAD'),
            'pipeline_hash': pipeline_hash(self.checkout),
            'units': [{'target': target.id, 'version': None, 'status': 'ready'}],
            'candidates': [candidate(Reader(self.checkout), target, None,
                                    {'src/generated/ko/articles.json': b'[]\n', 'src/generated/ja/articles.json': b'[]\n'})],
        }))

    def apply(self, *extra):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return main(['apply', '--root', str(ROOT), '--input-report', str(self.report),
                         '--checkout', str(self.checkout), *extra])

    def test_apply_uses_checkout_instead_of_hook_repository(self):
        self.prepare()
        caller = self.base / 'caller'
        self.git('init', str(caller))
        (caller / 'dirty.txt').write_text('unrelated')
        with patch.dict(os.environ, {'GIT_DIR': str(caller / '.git'), 'GIT_WORK_TREE': str(caller)}):
            self.assertEqual(self.apply(), 0)
        self.assertTrue((self.checkout / 'src/generated/ko/articles.json').is_file())

    def test_new_base_requires_explicit_revalidation_and_same_pipeline(self):
        self.prepare()
        (self.checkout / 'unrelated.txt').write_text('new main')
        self.commit()
        self.assertEqual(self.apply(), 2)
        self.assertFalse((self.checkout / 'src').exists())
        self.assertEqual(self.apply('--revalidate-base'), 0)
        self.assertEqual((self.checkout / 'src/generated/ja/articles.json').read_bytes(), b'[]\n')

    def test_changed_input_or_pipeline_rejects_every_candidate(self):
        for changed in ('src/generated/ja/articles.json', 'content-sync/content_sync/runner.py', 'content-sync/prompts/ko.md', 'content-sync/prompts/ja.md'):
            with self.subTest(changed=changed):
                self.prepare()
                path = self.checkout / changed
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('changed')
                self.commit()
                self.assertEqual(self.apply('--revalidate-base'), 2)
                self.assertFalse((self.checkout / 'src/generated/ko/articles.json').exists())

    def test_ignored_candidate_path_fails_before_writing_any_file(self):
        (self.checkout / '.gitignore').write_text('src/generated/ja/articles.json\n')
        self.commit()
        self.prepare()
        self.assertEqual(self.apply(), 2)
        self.assertFalse((self.checkout / 'src').exists())

    def test_internal_failure_and_dirty_checkout_are_not_publishable(self):
        self.prepare()
        report = json.loads(self.report.read_text())
        report['exit_code'] = 1
        report['units'].append({'target': 'home.events', 'version': None, 'status': 'failed', 'code': 'internal_error'})
        self.report.write_bytes(json_bytes(report))
        self.assertEqual(self.apply(), 2)
        self.assertFalse((self.checkout / 'src').exists())
        self.prepare()
        (self.checkout / 'manual.txt').write_text('keep')
        self.assertEqual(self.apply(), 2)
        self.assertEqual((self.checkout / 'manual.txt').read_text(), 'keep')

    def test_expected_partial_failure_can_publish_ready_unit(self):
        self.prepare()
        report = json.loads(self.report.read_text())
        report['exit_code'] = 1
        report['units'].append({'target': 'home.events', 'version': None, 'status': 'failed', 'code': 'source_http'})
        self.report.write_bytes(json_bytes(report))
        self.assertEqual(self.apply(), 0)

    def test_push_rejects_competing_commit_and_accepts_lost_success_response(self):
        remote = self.base / 'remote.git'
        self.git('init', '--bare', '-b', 'main', str(remote))
        self.git('remote', 'add', 'origin', str(remote))
        self.git('push', 'origin', 'main')
        base_sha = self.git('rev-parse', 'HEAD')
        (self.checkout / 'candidate.txt').write_text('validated')
        self.commit()
        candidate_sha = self.git('rev-parse', 'HEAD')
        script = workflow_script('site-release.yml', 'Push validated content')
        env = {**self.env, 'PUSH_TOKEN': 'fixture', 'EXPECTED_SHA': candidate_sha,
               'GITHUB_SERVER_URL': str(self.base), 'GITHUB_REPOSITORY': 'remote'}
        lost_response = '''git() {
            command git "$@"
            result=$?
            for argument in "$@"; do if [ "$argument" = push ] && [ "$result" = 0 ]; then return 1; fi; done
            return "$result"
        }
        '''
        result = subprocess.run(['bash', '-e', '-c', lost_response + script], cwd=self.checkout,
                                env=env, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.git('--git-dir', str(remote), 'rev-parse', 'main'), candidate_sha)
        self.git('checkout', '-B', 'competing', base_sha)
        (self.checkout / 'competing.txt').write_text('newer main')
        self.commit()
        competing_sha = self.git('rev-parse', 'HEAD')
        self.git('--git-dir', str(remote), 'update-ref', 'refs/heads/main', base_sha)
        self.git('push', 'origin', 'competing:main')
        self.git('checkout', 'main')
        result = subprocess.run(['bash', '-e', '-c', script], cwd=self.checkout,
                                env=env, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.git('--git-dir', str(remote), 'rev-parse', 'main'), competing_sha)


class WorkflowTests(unittest.TestCase):
    def shell(self, filename, step, env=None, prefix=''):
        with tempfile.TemporaryDirectory() as temporary:
            return subprocess.run(['bash', '-e', '-c', prefix + workflow_script(filename, step)], cwd=temporary,
                                  env={**os.environ, **(env or {})}, capture_output=True, text=True)

    def test_prepare_preserves_exit_status_and_literal_arguments(self):
        env = {'MODE': 'run', 'GROUP': 'docs', 'TARGET': 'docs.go', 'VERSION': 'main',
               'CONTENT_SYNC_ENV': 'production', 'MODEL': 'model with spaces', 'ALLOW_API': 'true'}
        result = self.shell('sync-content.yml', 'Sync or translate content', env,
                            'uv() { printf "%s\\n" "$@"; return 1; }\n')
        self.assertEqual(result.returncode, 1)
        arguments = result.stdout.splitlines()
        self.assertIn('model with spaces', arguments)
        self.assertIn('--allow-api', arguments)
        self.assertTrue({'--max-calls', '--max-unit-calls', '--max-tokens'}.isdisjoint(arguments))
        self.assertEqual(arguments[-3:], ['--model', 'model with spaces', '--allow-api'])

    def test_prepare_preserves_environment_models_without_a_model_argument(self):
        env = {'MODE': 'translate', 'GROUP': 'docs', 'TARGET': '', 'VERSION': '',
               'CONTENT_SYNC_ENV': 'production', 'MODEL': '', 'ALLOW_API': 'true',
               'OPENAI_MODEL': 'primary env', 'ANTHROPIC_MODEL': 'fallback env', 'OPENROUTER_MODEL': 'vendor/last'}
        result = self.shell('sync-content.yml', 'Sync or translate content', env,
                            'uv() { printf "%s\\n" "$CONTENT_SYNC_ENV" "$OPENAI_MODEL" "$ANTHROPIC_MODEL" "$OPENROUTER_MODEL" "$@"; }\n')
        self.assertEqual(result.returncode, 0, result.stderr)
        arguments = result.stdout.splitlines()
        self.assertEqual(arguments[:4], ['production', 'primary env', 'fallback env', 'vendor/last'])
        self.assertNotIn('--model', arguments)

    def test_publish_rejects_modes_without_candidates_before_work_starts(self):
        env = {'GROUP': 'docs', 'TARGET': '', 'VERSION': '', 'CHECKPOINT_RUN': '', 'CHECKPOINT_NAME': '',
               'GITHUB_REF': 'refs/heads/main'}
        for mode in ('plan', 'sync', 'translate', 'run', 'migrate'):
            for publish in ('true', 'false'):
                with self.subTest(mode=mode, publish=publish):
                    result = self.shell('sync-content.yml', 'Validate group and checkpoint selection',
                                        {**env, 'MODE': mode, 'PUBLISH': publish})
                    rejected = publish == 'true' and mode in {'plan', 'sync'}
                    self.assertEqual(result.returncode != 0, rejected, result.stderr)
                    if rejected:
                        self.assertIn('publish', result.stderr)

    def test_publish_rejects_non_main_refs_before_translation(self):
        env = {'MODE': 'run', 'GROUP': 'docs', 'TARGET': '', 'VERSION': '', 'CHECKPOINT_RUN': '', 'CHECKPOINT_NAME': ''}
        for ref in ('refs/heads/feature', 'refs/tags/main'):
            for publish in ('true', 'false'):
                with self.subTest(ref=ref, publish=publish):
                    result = self.shell('sync-content.yml', 'Validate group and checkpoint selection',
                                        {**env, 'GITHUB_REF': ref, 'PUBLISH': publish})
                    self.assertEqual(result.returncode != 0, publish == 'true', result.stderr)

    def test_plan_summary_reports_change_counts_and_notice(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'content-sync').symlink_to(ROOT / 'content-sync', target_is_directory=True)
            report = root / '.cache/content-sync/docs/report.json'
            report.parent.mkdir(parents=True)
            report.write_text(json.dumps({'mode': 'plan', 'candidates': [], 'units': [
                {'target': 'docs.rust', 'version': '0.x', 'status': 'planned', 'calls': 0,
                 'plan': {'added': ['new.md'], 'changed': ['a.md', 'b.md'], 'deleted': [],
                          'missing': [], 'manual': ['ko/a.md']}}]}))
            summary = root / 'summary'
            script = workflow_script('sync-content.yml', 'Read candidate report').replace('python - ', f'{sys.executable} - ')
            result = subprocess.run(['bash', '-e', '-c', script], cwd=root, capture_output=True, text=True,
                env={**os.environ, 'GROUP': 'docs', 'GITHUB_OUTPUT': str(root / 'output'),
                     'GITHUB_STEP_SUMMARY': str(summary), 'GITHUB_RUN_ID': '1', 'GITHUB_RUN_ATTEMPT': '1'})
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('| docs.rust/0.x | planned | 1 | 2 | 0 | 0 | 1 | 0 |', summary.read_text())
            self.assertIn('::notice', result.stdout)

    def test_invalid_report_and_missing_report_leave_failure_summary(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'content-sync').symlink_to(ROOT / 'content-sync', target_is_directory=True)
            report = root / '.cache/content-sync/docs/report.json'
            report.parent.mkdir(parents=True)
            report.write_text(json.dumps({'schema': 1, 'mode': 'run', 'exit_code': 1, 'candidates': [], 'units': [
                {'target': 'docs.rust', 'version': '0.x', 'status': 'failed', 'calls': 0,
                 'code': 'internal_error', 'message': 'missing | field\nnext', 'revision': 'abc', 'resume': True}]}))
            summary = root / 'summary'
            script = workflow_script('sync-content.yml', 'Read candidate report').replace('python - ', f'{sys.executable} - ')
            env = {**os.environ, 'GROUP': 'docs', 'GITHUB_OUTPUT': str(root / 'output'),
                   'GITHUB_STEP_SUMMARY': str(summary), 'GITHUB_RUN_ID': '1', 'GITHUB_RUN_ATTEMPT': '1'}
            result = subprocess.run(['bash', '-e', '-c', script], cwd=root, capture_output=True, text=True, env=env)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('docs.rust/0.x', summary.read_text())
            self.assertIn('internal_error', summary.read_text())
            self.assertIn('missing &#124; field<br>next', summary.read_text())
            self.assertIn('abc', summary.read_text())
            self.assertFalse((root / 'output').exists())
            report.unlink()
            summary.write_text('')
            result = subprocess.run(['bash', '-e', '-c', script], cwd=root, capture_output=True, text=True, env=env)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('보고서가 없습니다', summary.read_text())

    def test_six_failed_attempts_remain_in_actions_summary_and_failure_result(self):
        from content_sync.provider import ProviderConfig, ProviderError, Translator
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'content-sync').symlink_to(ROOT / 'content-sync', target_is_directory=True)
            report_path = root / '.cache/content-sync/docs/report.json'
            report_path.parent.mkdir(parents=True)
            def failed(config, *_):
                raise ProviderError('http_503', retry=True, failover=True, http_status=503,
                                    provider_code='overloaded', message='unavailable | <details>', request_id=f'req-{config.name}')
            translator = Translator(ProviderConfig('openai', 'primary'), cache=root / 'cache', adapter=failed,
                                   backups=(ProviderConfig('claude', 'backup'), ProviderConfig('openrouter', 'vendor/last')),
                                   sleep=lambda _: None)
            translator.context = {'target': 'docs.go', 'version': 'main'}
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(ProviderError):
                translator.translate({'document': 'routing.md', 'locale': 'ja'}, str)
            report = {'schema': 1, 'mode': 'translate', 'exit_code': 1, 'candidates': [], 'units': [
                {'target': 'docs.go', 'version': 'main', 'status': 'failed', 'calls': 6,
                 'code': 'http_503', 'message': 'All APIs failed'}], 'attempts': translator.attempts}
            report_path.write_text(json.dumps(report))
            summary = root / 'summary'
            script = workflow_script('sync-content.yml', 'Read candidate report').replace('python - ', f'{sys.executable} - ')
            result = subprocess.run(['bash', '-e', '-c', script], cwd=root, capture_output=True, text=True,
                env={**os.environ, 'GROUP': 'docs', 'GITHUB_OUTPUT': str(root / 'output'),
                     'GITHUB_STEP_SUMMARY': str(summary), 'GITHUB_RUN_ID': '1', 'GITHUB_RUN_ATTEMPT': '1'})
            self.assertEqual(result.returncode, 0, result.stderr)
            text = summary.read_text()
            self.assertEqual(text.count('docs.go/main · routing.md · ja'), 6)
            for provider in ('openai', 'claude', 'openrouter'):
                self.assertEqual(text.count(f'req-{provider}'), 2)
            self.assertIn('unavailable &#124; &lt;details&gt;', text)
            self.assertIn('| 6 · 2 | openrouter · vendor/last | 503 |', text)
            self.assertTrue(report_path.is_file())
            result = self.shell('sync-content.yml', 'Preserve incomplete status',
                                {'PREPARE_RESULT': 'success', 'SYNC_OUTCOME': 'failure', 'RELEASE_RESULT': 'skipped'})
            self.assertNotEqual(result.returncode, 0)

    def test_site_browser_coverage_for_pull_requests_and_releases(self):
        for event in ('pull_request', 'push', 'schedule', 'workflow_dispatch'):
            with self.subTest(event=event):
                result = self.shell('site-release.yml', 'Validate site',
                                    {'RUNNER_TEMP': '.', 'GITHUB_EVENT_NAME': event}, '''
npm() { if [ "$2" = test:e2e ]; then printf '%s\\n' "$@"; fi; }
make() { :; }
npx() { :; }
curl() { :; }
git() { :; }
''')
                self.assertEqual(result.returncode, 0, result.stderr)
                args = result.stdout.splitlines()
                self.assertIn('test:e2e', args)
                specs = [arg for arg in args if arg.endswith('.spec.ts')]
                if event == 'pull_request':
                    self.assertEqual(specs, [])
                    self.assertIn('--grep-invert', args)
                    excluded = args[args.index('--grep-invert') + 1]
                    self.assertRegex('build.spec.ts', excluded)
                    self.assertRegex('@extended-viewport', excluded)
                    self.assertNotRegex('navbar.spec.ts', excluded)
                else:
                    self.assertNotIn('--grep-invert', args)
                    self.assertCountEqual(specs, ['tests/e2e/homepage.spec.ts', 'tests/e2e/framework-landings.spec.ts',
                                                  'tests/e2e/document-markdown.spec.ts'])

    def test_site_server_failure_stops_before_browser_tests_and_prints_log(self):
        with tempfile.TemporaryDirectory() as temporary:
            result = self.shell('site-release.yml', 'Validate site', {'RUNNER_TEMP': temporary}, '''
npm() {
  if [ "$2" = serve ]; then echo 'server failed'; return 1; fi
  if [ "$2" = test:e2e ]; then echo 'browser tests ran'; fi
}
make() { :; }
npx() { :; }
curl() { return 1; }
sleep() { :; }
seq() { echo 1; }
git() { :; }
''')
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn('browser tests ran', result.stdout)
        self.assertIn('Site preview did not start', result.stderr)

    def test_group_and_checkpoint_rejections(self):
        base = {'MODE': 'sync', 'GROUP': 'docs', 'TARGET': '', 'VERSION': '', 'CHECKPOINT_RUN': '', 'CHECKPOINT_NAME': ''}
        for values in ({'MODE': 'unknown'}, {'GROUP': 'metrics'}, {'TARGET': 'home.articles'}, {'CHECKPOINT_RUN': '123'},
                       {'GROUP': 'home', 'VERSION': 'main'}):
            result = self.shell('sync-content.yml', 'Validate group and checkpoint selection', {**base, **values})
            self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.shell('sync-content.yml', 'Validate group and checkpoint selection', base).returncode, 0)

    def test_checkpoint_selection_restores_latest_same_branch_and_group(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            artifacts = []
            for identifier, group, branch, expired, repository in [
                    (1, 'docs', 'main', False, 42), (2, 'docs', 'main', False, 42),
                    (3, 'home', 'main', False, 42), (4, 'docs', 'feature', False, 42),
                    (5, 'docs', 'main', True, 42), (6, 'docs', 'main', False, 99)]:
                artifacts.append({'id': identifier, 'name': f'content-sync-{group}-checkpoint-{identifier}-1',
                                  'expired': expired, 'created_at': f'2026-12-0{identifier}T00:00:00Z',
                                  'workflow_run': {'id': identifier, 'head_branch': branch,
                                                   'head_repository_id': repository, 'repository_id': 42}})
            fixture = root / 'artifacts.json'
            fixture.write_text(json.dumps([{'artifacts': artifacts}]))
            executable = root / 'gh'
            executable.write_text('#!/bin/sh\ncat "$ARTIFACT_FIXTURE"\n')
            executable.chmod(0o755)
            (root / 'python').symlink_to(sys.executable)
            output = root / 'output'
            env = {'PATH': f'{root}{os.pathsep}{os.environ["PATH"]}', 'ARTIFACT_FIXTURE': str(fixture),
                   'GROUP': 'docs', 'GITHUB_REF_NAME': 'main', 'GITHUB_REPOSITORY': 'fixture/repository',
                   'GITHUB_OUTPUT': str(output), 'GITHUB_STEP_SUMMARY': str(root / 'summary'),
                   'CHECKPOINT_RUN': '', 'CHECKPOINT_NAME': ''}
            result = self.shell('sync-content.yml', 'Select checkpoint', env)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(output.read_text().splitlines(), ['run_id=2', 'name=content-sync-docs-checkpoint-2-1'])
            executable.write_text('#!/bin/sh\nexit 99\n')
            output.write_text('')
            result = self.shell('sync-content.yml', 'Select checkpoint',
                                {**env, 'CHECKPOINT_RUN': '10', 'CHECKPOINT_NAME': 'explicit-checkpoint'})
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(output.read_text().splitlines(), ['run_id=10', 'name=explicit-checkpoint'])

    def test_release_branch_and_partial_failure_status(self):
        for ref_type, ref_name, status in [('branch', 'main', 0), ('branch', 'feature', 1), ('tag', 'main', 1)]:
            result = self.shell('site-release.yml', 'Validate deployment branch',
                                {'REF_TYPE': ref_type, 'REF_NAME': ref_name})
            self.assertEqual(result.returncode, status)
        for prepare, sync, release, success in [('success', 'failure', 'success', False),
                ('failure', '', 'skipped', False), ('success', 'success', 'failure', False),
                ('success', 'success', 'skipped', True), ('success', 'success', 'success', True)]:
            result = self.shell('sync-content.yml', 'Preserve incomplete status',
                                {'PREPARE_RESULT': prepare, 'SYNC_OUTCOME': sync, 'RELEASE_RESULT': release})
            self.assertEqual(result.returncode == 0, success)

    def test_deploy_gate_skips_old_artifact_even_when_newer_build_failed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for current, expected in [('same', 'deploy=true'), ('newer', 'deploy=false')]:
                output = root / current
                env = {'CURRENT_SHA': current, 'EXPECTED_SHA': 'same', 'GITHUB_REPOSITORY': 'fixture',
                       'GITHUB_OUTPUT': str(output), 'GITHUB_STEP_SUMMARY': str(root / 'summary')}
                result = self.shell('site-release.yml', 'Skip superseded deployment', env,
                                    'gh() { printf "%s" "$CURRENT_SHA"; }\n')
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(output.read_text().strip(), expected)


if __name__ == '__main__':
    unittest.main()
