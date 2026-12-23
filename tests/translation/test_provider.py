import io
import json
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stderr
from pathlib import Path
from unittest.mock import patch

import httpx

from content_sync.common import SyncError
from content_sync.provider import ApiAdapter, CliAdapter, ProviderConfig, ProviderError, Reply, Translator, translated_fields


class ProviderTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.cache = Path(self.directory.name)
        self.primary = ProviderConfig("openai", "test")
        self.backup = ProviderConfig("claude", "backup")

    def translator(self, adapter, **kwargs):
        return Translator(self.primary, cache=self.cache, adapter=adapter, sleep=lambda _: None, **kwargs)

    def test_locale_guidance_is_in_prompt_and_invalidates_cache(self):
        prompts = []
        def adapter(config, prompt, timeout):
            prompts.append(prompt)
            return Reply('ok')
        first = self.translator(adapter)
        first.translate({'locale': 'ko'}, str)
        self.assertIn('프로바이더', prompts[0])
        guidance = self.cache / 'prompts'; guidance.mkdir()
        (guidance / 'ko.md').write_text('새 번역 지침')
        with patch('content_sync.provider.PROMPTS', guidance):
            second = self.translator(adapter)
            second.translate({'locale': 'ko'}, str)
        self.assertEqual(len(prompts), 2)
        self.assertIn('새 번역 지침', prompts[1])

    def test_japanese_guidance_keeps_lines_and_invalidates_cached_translation(self):
        prompts = []
        def adapter(config, prompt, timeout):
            prompts.append(prompt)
            return Reply('ok')
        guidance = self.cache / 'prompts'; guidance.mkdir()
        file = guidance / 'ja.md'
        file.write_text('# 日本語\n\n| Term | Meaning |\n| application | アプリケーション |\n')
        with patch('content_sync.provider.PROMPTS', guidance):
            self.translator(adapter).translate({'locale': 'ja'}, str)
            self.translator(adapter).translate({'locale': 'ja'}, str)
            file.write_text(file.read_text() + '\n追加の翻訳指示\n')
            self.translator(adapter).translate({'locale': 'ja'}, str)
        self.assertEqual(len(prompts), 2)
        self.assertIn('| Term | Meaning |\n| application | アプリケーション |', prompts[0])
        self.assertIn('追加の翻訳指示', prompts[1])

    def test_korean_provider_glossary_rejects_new_variants(self):
        for value in ('서비스 제공자를 등록합니다.', '서비스 공급자를 등록합니다.'):
            with self.assertRaises(SyncError) as error:
                translated_fields(json.dumps({'text': value}), {'text': 'Register the service provider.'}, 'ko')
            self.assertEqual(error.exception.code, 'glossary_mismatch')
        self.assertEqual(translated_fields('{"text":"서비스 프로바이더를 등록합니다."}',
                         {'text': 'Register the service provider.'}, 'ko')['text'], '서비스 프로바이더를 등록합니다.')

    def test_preserved_names_and_identifiers_do_not_require_added_locale_text(self):
        for locale in ('ko', 'ja'):
            for source in ('Laracon EU', 'Laracon India', 'Laravel Live Japan', '**Passport**',
                           'SQL Server', 'Google Cloud', 'GraphQL', 'OAuth', 'accessor', 'Castable',
                           'Amazon', 'Cashier-Paddle', 'IDs', '**PHP**', '**JSON-LD**', '**PHP / JSON**',
                           '**whereBetween / orWhereBetween**'):
                with self.subTest(locale=locale, source=source):
                    self.assertEqual(translated_fields(json.dumps({'name': source}), {'name': source}, locale), {'name': source})
            for source in ('Getting Started', 'Install Passport', 'The application uses Passport.',
                           '**DO NOT DELETE THIS FILE**', '**MUST**', '**NEVER**'):
                with self.subTest(locale=locale, source=source), self.assertRaisesRegex(SyncError, 'field name'):
                    translated_fields(json.dumps({'name': source}), {'name': source}, locale)
            with self.assertRaisesRegex(SyncError, 'field name'):
                translated_fields('{"name":"**Python**"}', {'name': '**PHP**'}, locale)
        with self.assertRaisesRegex(SyncError, 'field name'):
            translated_fields('{"name":""}', {'name': 'Title'}, 'ko')

    def test_failover_and_durable_resume(self):
        calls = []
        def adapter(config, prompt, timeout):
            calls.append(config.name)
            if config.name == "openai":
                raise ProviderError("http_503", retry=True, failover=True)
            return Reply('{"title":"제목"}')
        validate = lambda text: translated_fields(text, {"title": "Title"}, "ko")
        first = self.translator(adapter, backups=(self.backup,))
        self.assertEqual(first.translate({"source": "Title"}, validate), {"title": "제목"})
        self.assertEqual(calls, ["openai", "openai", "claude"])
        second = self.translator(adapter, backups=(self.backup,))
        self.assertEqual(second.translate({"source": "Title"}, validate), {"title": "제목"})
        self.assertEqual(second.calls, 0)

    def test_content_repair_stops_after_one_retry_without_backup(self):
        translator = self.translator(lambda *_: Reply('{}'))
        with self.assertRaises(SyncError):
            translator.translate({}, lambda text: translated_fields(text, {"title": "Title"}, "ko"))
        self.assertEqual(translator.calls, 2)
        self.assertEqual([event['provider'] for event in translator.attempts], ['openai'] * 2)
        self.assertEqual(list(self.cache.iterdir()), [])

    def test_cli_content_repair_keeps_three_attempts_without_api_fallback(self):
        translator = Translator(ProviderConfig('cli', 'test'), cache=self.cache, adapter=lambda *_: Reply('{}'))
        with self.assertRaises(SyncError):
            translator.translate({}, lambda text: translated_fields(text, {'title': 'Title'}, 'ko'))
        self.assertEqual(translator.calls, 3)
        self.assertEqual([event['provider'] for event in translator.attempts], ['cli'] * 3)

    def test_content_repair_identifies_the_field_and_missing_marker(self):
        def adapter(config, prompt, timeout):
            if 'field title' in prompt and '⟦P0⟧ expected 1, got 0' in prompt:
                return Reply('{"title":"제목 ⟦P0⟧"}')
            return Reply('{"title":"제목"}')
        translator = self.translator(adapter)
        actual = translator.translate({}, lambda value: translated_fields(value, {'title': 'Title ⟦P0⟧'}, 'ko'))
        self.assertEqual(actual, {'title': '제목 ⟦P0⟧'})
        self.assertEqual(translator.calls, 2)

    def test_content_repair_identifies_a_duplicated_marker(self):
        def adapter(config, prompt, timeout):
            if 'field 33' in prompt and '⟦P2⟧ expected 1, got 2' in prompt:
                return Reply('{"33":"요청을 ⟦P2⟧에 전달하면 응답합니다."}')
            return Reply('{"33":"⟦P2⟧에 전달합니다. ⟦P2⟧가 응답합니다."}')
        translator = self.translator(adapter)
        actual = translator.translate({}, lambda value: translated_fields(value, {'33': 'Pass to ⟦P2⟧, which responds.'}, 'ko'))
        self.assertEqual(actual['33'].count('⟦P2⟧'), 1)
        self.assertEqual(translator.calls, 2)

    def test_repeated_marker_failure_uses_backup_and_caches_only_valid_translation(self):
        fields = {'272': 'Use ⟦P2⟧ (which accepts a single middleware or ⟦P3⟧).'}
        payload = {'locale': 'ko', 'document': 'ai.md', 'fields': fields}
        prompts = []
        def adapter(config, prompt, timeout):
            prompts.append(prompt)
            if config == self.primary:
                return Reply('{"272":"⟦P2⟧를 씁니다. ⟦P2⟧는 미들웨어 하나 또는 ⟦P3⟧을 받습니다."}')
            return Reply('{"272":"미들웨어 하나 또는 ⟦P3⟧을 받는 ⟦P2⟧를 씁니다."}')
        def validate(text):
            return translated_fields(text, fields, 'ko')
        translator = self.translator(adapter, backups=(self.backup,))
        result = translator.translate(payload, validate)
        self.assertEqual(result['272'].count('⟦P2⟧'), 1)
        self.assertIn('field 272: ⟦P2⟧ expected 1, got 2', prompts[1])
        self.assertEqual(prompts[0], prompts[2])
        self.assertEqual([e['action'] for e in translator.attempts], ['repair', 'fallback', 'success'])
        self.assertEqual(translator.attempts[1]['failover'], self.backup.name)
        self.assertEqual(translator.attempts[2]['provider'], self.backup.name)
        resumed = self.translator(adapter, backups=(self.backup,), max_calls=0)
        self.assertEqual(resumed.translate(payload, validate), result)
        self.assertEqual(resumed.reused, 1)

    def test_blocked_backup_reports_stop_in_attempts_and_stderr(self):
        for limits, reason in [({'max_calls': 2}, 'budget_exhausted'),
                               ({'max_tokens': 20000}, 'budget_exhausted'),
                               ({'seconds': 2}, 'deadline')]:
            with self.subTest(limits=limits):
                calls = []

                def adapter(config, *_):
                    calls.append(config.name)
                    return Reply('{}')

                translator = self.translator(adapter, backups=(self.backup,), clock=lambda: len(calls), **limits)
                with redirect_stderr(io.StringIO()) as output, self.assertRaises(SyncError) as error:
                    translator.translate({}, lambda text: translated_fields(text, {'title': 'Title'}, 'ko'))
                self.assertEqual(error.exception.code, reason)
                self.assertEqual(calls, ['openai', 'openai'])
                self.assertEqual([e['action'] for e in translator.attempts], ['repair', 'stop'])
                last = translator.attempts[-1]
                self.assertEqual(last['error'], 'field_mismatch')
                self.assertEqual(last['stop_reason'], reason)
                self.assertNotIn('failover', last)
                self.assertEqual([json.loads(line.removeprefix('content-sync attempt '))
                                  for line in output.getvalue().splitlines()], translator.attempts)

    def test_invalid_translations_stop_after_two_attempts_per_api_and_preserve_last_error(self):
        def adapter(config, *_):
            return Reply('{"title":"제목 ⟦P9⟧"}' if config.name == 'openrouter' else '{}')
        translator = self.translator(adapter, backups=(self.backup, ProviderConfig('openrouter', 'vendor/last')))
        with self.assertRaises(SyncError) as error:
            translator.translate({}, lambda text: translated_fields(text, {'title': 'Title'}, 'ko'))
        self.assertEqual(error.exception.code, 'protected_content')
        self.assertIn('⟦P9⟧ expected 0, got 1', str(error.exception))
        self.assertEqual([e['provider'] for e in translator.attempts], ['openai'] * 2 + ['claude'] * 2 + ['openrouter'] * 2)
        self.assertEqual([e['action'] for e in translator.attempts],
                         ['repair', 'fallback', 'repair', 'fallback', 'repair', 'stop'])
        self.assertEqual(list(self.cache.iterdir()), [])

    def test_rate_limit_retries_before_switching_provider(self):
        calls = []
        def adapter(config, *_):
            calls.append(config.name)
            raise ProviderError("http_429", retry=True, failover=True)
        with self.assertRaises(ProviderError):
            self.translator(adapter, backups=(self.backup,)).translate({}, str)
        self.assertEqual(calls, ["openai"] * 2 + ["claude"] * 2)

    def test_fatal_errors_are_not_retried_or_sent_to_backups(self):
        for code in ('refusal', 'invalid_response', 'incomplete', 'empty_response'):
            with self.subTest(code=code):
                def adapter(*_):
                    raise ProviderError(code)
                translator = self.translator(adapter, backups=(self.backup,))
                with self.assertRaises(ProviderError) as error:
                    translator.translate({}, str)
                self.assertEqual(error.exception.code, code)
                self.assertEqual(translator.calls, 1)

    def test_budget_prevents_call_and_changed_input_invalidates_cache(self):
        translator = self.translator(lambda *_: Reply('ok'), max_calls=1)
        self.assertEqual(translator.translate({"source": "one"}, str), "ok")
        with self.assertRaises(SyncError):
            translator.translate({"source": "two"}, str)
        self.assertEqual(translator.calls, 1)

    def test_only_explicit_deadline_stops_new_requests(self):
        now = 0
        limited = self.translator(lambda *_: self.fail('expired'), clock=lambda: now, seconds=3000)
        default = self.translator(lambda *_: Reply('ok'), clock=lambda: now)
        now = 3000
        with self.assertRaises(SyncError) as error:
            limited.translate({}, str)
        self.assertEqual(error.exception.code, 'deadline')
        self.assertEqual(default.translate({}, str), 'ok')

    def test_budget_settles_each_response_including_repairs_and_skips_cache_hits(self):
        replies = iter([Reply('bad', input_tokens=100, output_tokens=20),
                        Reply('ok', input_tokens=200, output_tokens=1500)])
        translator = self.translator(lambda *_: next(replies), max_tokens=10000)

        def validate(text):
            if text == 'bad':
                raise SyncError('invalid_json', 'invalid')
            return text

        self.assertEqual(translator.translate({}, validate), 'ok')
        self.assertEqual(translator.translate({}, validate), 'ok')
        with self.assertRaisesRegex(SyncError, '토큰 한도'):
            translator.translate({'source': 'next'}, validate)
        self.assertEqual(translator.calls, 2)
        self.assertEqual(translator.tokens, 1820)
        self.assertGreater(translator.reserved_tokens, translator.max_tokens)

    def test_budget_keeps_reservation_for_incomplete_usage(self):
        for inputs, outputs in [(None, None), (50, None), (None, 20), (-1, 20)]:
            with self.subTest(inputs=inputs, outputs=outputs):
                reply = Reply('ok', input_tokens=inputs, output_tokens=outputs)
                translator = self.translator(lambda *_: reply, max_tokens=10000)
                translator.translate({'id': [inputs, outputs]}, str)
                with self.assertRaisesRegex(SyncError, '토큰 한도'):
                    translator.translate({'source': 'next'}, str)
                self.assertEqual(translator.calls, 1)
                self.assertEqual(translator.tokens, translator.reserved_tokens)

    def test_oversize_never_calls_adapter(self):
        translator = self.translator(lambda *_: self.fail("called"))
        with self.assertRaisesRegex(SyncError, "분할"):
            translator.translate({"source": "x" * 40000}, str)

    def test_timeout_failover_records_uncertainty_and_deadline_stops_wait(self):
        def adapter(config, *_):
            if config.name == 'openai':
                raise ProviderError('timeout', retry=True, failover=True, uncertain=True, request_id='request-1')
            return Reply('ok')
        translator = self.translator(adapter, backups=(self.backup,))
        self.assertEqual(translator.translate({}, str), 'ok')
        self.assertEqual(translator.calls, 3)
        self.assertTrue(translator.attempts[0]['uncertain'])
        self.assertEqual(translator.attempts[0]['request_id'], 'request-1')
        self.assertEqual(translator.tokens, translator.reserved_tokens)
        def delayed(*_):
            raise ProviderError('http_429', retry=True, delay=120)
        translator = Translator(self.primary, cache=self.cache, adapter=delayed, clock=lambda: 0,
                                sleep=lambda _: self.fail('cannot wait beyond deadline'), seconds=60)
        with self.assertRaises(SyncError) as raised:
            translator.translate({'different': True}, str)
        self.assertEqual(raised.exception.code, 'deadline')
        self.assertEqual(translator.calls, 1)

    def test_long_retry_after_or_insufficient_time_uses_available_backup(self):
        for delay, seconds in [(60, 60), (61, None), (2900, 3000)]:
            with self.subTest(delay=delay, seconds=seconds):
                def adapter(config, *_):
                    if config == self.primary:
                        raise ProviderError('http_429', retry=True, failover=True, delay=delay)
                    return Reply('ok')
                translator = Translator(self.primary, cache=self.cache, adapter=adapter, backups=(self.backup,),
                                        clock=lambda: 0, seconds=seconds, sleep=lambda _: self.fail('unexpected wait'))
                self.assertEqual(translator.translate({'id': delay}, str), 'ok')
                self.assertEqual([(e['attempt'], e['action']) for e in translator.attempts],
                                 [(1, 'fallback'), (2, 'success')])
                self.assertEqual(translator.attempts[0]['failover'], self.backup.name)

    def test_retry_after_is_logged_before_waiting_and_never_shortened(self):
        for delay, backups in [(60, (self.backup,)), (7200, ())]:
            with self.subTest(delay=delay), redirect_stderr(io.StringIO()) as output:
                calls, waits = [], []

                def adapter(config, *_):
                    calls.append(config.name)
                    if len(calls) == 1:
                        raise ProviderError('http_503', retry=True, failover=True, delay=delay)
                    return Reply('ok')

                def sleep(wait):
                    waits.append(wait)
                    self.assertIn('http_503', output.getvalue())
                    self.assertIn(str(delay), output.getvalue())

                translator = Translator(self.primary, cache=self.cache, adapter=adapter, backups=backups, sleep=sleep)
                self.assertEqual(translator.translate({}, str), 'ok')
                self.assertEqual(waits, [delay])
                self.assertEqual(calls, ['openai', 'openai'])

    def test_three_providers_retry_once_each_and_preserve_failure_details(self):
        calls = []
        def adapter(config, *_):
            calls.append(config.name)
            raise ProviderError('http_503', retry=True, failover=True, http_status=503,
                                provider_code='overloaded_error', message='Temporarily unavailable',
                                request_id=f'request-{len(calls)}')
        translator = self.translator(adapter, backups=(self.backup, ProviderConfig('openrouter', 'vendor/backup')))
        with self.assertRaises(ProviderError):
            translator.translate({'document': 'routing.md', 'locale': 'ko'}, str)
        self.assertEqual(calls, ['openai'] * 2 + ['claude'] * 2 + ['openrouter'] * 2)
        self.assertEqual([event['provider_attempt'] for event in translator.attempts], [1, 2, 1, 2, 1, 2])
        self.assertEqual([event['action'] for event in translator.attempts],
                         ['retry', 'fallback', 'retry', 'fallback', 'retry', 'stop'])
        for number, event in enumerate(translator.attempts, 1):
            self.assertEqual(event['attempt'], number)
            self.assertEqual(event['http_status'], 503)
            self.assertEqual(event['provider_code'], 'overloaded_error')
            self.assertEqual(event['request_id'], f'request-{number}')
            self.assertEqual(event['document'], 'routing.md')
            self.assertEqual(event['locale'], 'ko')
            self.assertIn('duration_ms', event)
        self.assertEqual(list(self.cache.iterdir()), [])

    def test_retry_success_prevents_fallback_and_each_chunk_starts_with_openai(self):
        calls = []
        def adapter(config, *_):
            calls.append(config.name)
            if len(calls) % 2:
                raise ProviderError('http_401', retry=True, failover=True)
            return Reply('ok')
        translator = self.translator(adapter, backups=(self.backup, ProviderConfig('openrouter', 'vendor/backup')))
        self.assertEqual(translator.translate({'source': 'one'}, str), 'ok')
        self.assertEqual(translator.translate({'source': 'two'}, str), 'ok')
        self.assertEqual(calls, ['openai'] * 4)

    def test_second_fallback_model_invalidates_cache_and_budget_stops_chain(self):
        calls = []
        def adapter(config, *_):
            calls.append(config.name)
            if config.name != 'openrouter':
                raise ProviderError('http_503', retry=True, failover=True)
            return Reply('ok')
        for model in ('vendor/first', 'vendor/second'):
            translator = self.translator(adapter, backups=(self.backup, ProviderConfig('openrouter', model)))
            self.assertEqual(translator.translate({}, str), 'ok')
            self.assertEqual(translator.calls, 5)
        translator = self.translator(adapter, backups=(self.backup, ProviderConfig('openrouter', 'vendor/second')))
        translator.translate({}, str)
        self.assertEqual(translator.calls, 0)
        waits = []
        limited = Translator(self.primary, cache=self.cache, adapter=adapter, sleep=waits.append,
                             backups=(self.backup, ProviderConfig('openrouter', 'vendor/third')), max_calls=3)
        with self.assertRaises(SyncError) as error:
            limited.translate({}, str)
        self.assertEqual(error.exception.code, 'budget_exhausted')
        self.assertEqual(limited.calls, 3)
        self.assertEqual(len(waits), 1)
        self.assertEqual(limited.attempts[-1]['action'], 'stop')
        self.assertEqual(limited.attempts[-1]['stop_reason'], 'budget_exhausted')
        self.assertNotIn('retry_after_seconds', limited.attempts[-1])

    def test_cached_reply_is_revalidated_before_reuse(self):
        translator = self.translator(lambda *_: Reply('old'))
        translator.translate({}, str)
        def validate(value):
            if value != 'new': raise SyncError('updated_validator', 'old output rejected')
            return value
        second = self.translator(lambda *_: Reply('new'))
        self.assertEqual(second.translate({}, validate), 'new')
        self.assertEqual(second.calls, 1)
        self.assertEqual(second.reused, 0)

    def test_cli_shares_login_but_isolates_configuration_and_api_keys(self):
        auth = self.cache / 'auth';auth.mkdir()
        (auth / 'auth.json').write_text('{"fixture":true}')
        (auth / 'auth.json').chmod(0o600)
        executable = self.cache / 'codex-fixture'
        record = self.cache / 'invocation.json'
        executable.write_text(f'#!{sys.executable}\n' + '''import json,os,sys
from pathlib import Path
args=sys.argv[1:]
result=Path(args[args.index('--output-last-message')+1])
record={'args':args,'cwd':str(Path.cwd()),'api_key':os.environ.get('OPENAI_API_KEY'),
        'auth_target':str((Path(os.environ['CODEX_HOME'])/'auth.json').resolve()),
        'auth_link':(Path(os.environ['CODEX_HOME'])/'auth.json').is_symlink(),
        'auth_mode':(Path(os.environ['CODEX_HOME'])/'auth.json').stat().st_mode & 0o777,
        'prompt':sys.stdin.read()}
''' + f'Path({str(record)!r}).write_text(json.dumps(record))\nresult.write_text("translated")\n')
        executable.chmod(0o755)
        with patch.dict(os.environ, {'OPENAI_API_KEY': 'must-not-inherit'}):
            reply = CliAdapter(auth, str(executable))(ProviderConfig('cli', 'test'), 'input only', 2)
        captured = json.loads(record.read_text())
        self.assertEqual(reply.text, 'translated')
        self.assertEqual(captured['prompt'], 'input only')
        self.assertIsNone(captured['api_key'])
        self.assertEqual(captured['auth_mode'], 0o600)
        self.assertEqual(Path(captured['auth_target']), (auth / 'auth.json').resolve())
        self.assertTrue(captured['auth_link'])
        self.assertIn('cli_auth_credentials_store="file"', captured['args'])
        self.assertFalse(Path(captured['cwd']).exists())
        self.assertEqual((auth / 'auth.json').read_text(), '{"fixture":true}')
        for flag in ('--ignore-user-config', '--ignore-rules', '--ephemeral', '--strict-config'):
            self.assertIn(flag, captured['args'])
        self.assertIn('read-only', captured['args'])

    def test_json_contract_protects_fields_language_and_markers(self):
        for value in ['[]', '{"title":3}', '{"x":"제목"}', '{"title":"Title"}', '{"title":"제목"}']:
            with self.subTest(value=value), self.assertRaises(SyncError):
                translated_fields(value, {"title": "Title ⟦P0⟧"}, "ko")

    def test_korean_task_glossary_preserves_existing_terminology(self):
        with self.assertRaisesRegex(SyncError, 'task as 작업'):
            translated_fields('{"row":"태스크를 실행합니다."}', {'row': 'Run tasks.'}, 'ko')
        self.assertEqual(translated_fields('{"row":"작업을 실행합니다."}', {'row': 'Run tasks.'}, 'ko'),
                         {'row': '작업을 실행합니다.'})

    def test_cli_preserves_refresh_even_when_translation_fails(self):
        auth = self.cache / 'auth';auth.mkdir()
        auth_file = auth / 'auth.json'
        executable = self.cache / 'codex-refresh-fixture'
        for returncode in (0, 1):
            with self.subTest(returncode=returncode):
                auth_file.write_text('{"fixture":"old"}')
                executable.write_text(f'#!{sys.executable}\n' + '''import os,sys
from pathlib import Path
args=sys.argv[1:]
sys.stdin.read()
(Path(os.environ['CODEX_HOME'])/'auth.json').write_text('{"fixture":"refreshed"}')
Path(args[args.index('--output-last-message')+1]).write_text('translated')
''' + f'sys.exit({returncode})\n')
                executable.chmod(0o755)
                adapter = CliAdapter(auth, str(executable))
                if returncode:
                    with self.assertRaises(ProviderError):
                        adapter(ProviderConfig('cli', 'test'), 'input only', 2)
                else:
                    self.assertEqual(adapter(ProviderConfig('cli', 'test'), 'input only', 2).text, 'translated')
                self.assertEqual(json.loads(auth_file.read_text()), {'fixture': 'refreshed'})

    def test_api_disabled_before_network(self):
        adapter = ApiAdapter(transport=httpx.MockTransport(lambda _: self.fail("network")))
        self.addCleanup(adapter.close)
        with self.assertRaisesRegex(ProviderError, "api_disabled"):
            adapter(self.primary, "prompt", 1)

    def api(self, response, provider="openai"):
        requests = []
        def handler(request):
            requests.append(request)
            return response
        adapter = ApiAdapter(allow_api=True, transport=httpx.MockTransport(handler))
        self.addCleanup(adapter.close)
        config = ProviderConfig(provider, "test")
        return adapter, config, requests

    @patch.dict(os.environ, {"OPENAI_API_KEY": "test", "ANTHROPIC_API_KEY": "test", "OPENROUTER_API_KEY": "test"})
    def test_api_adapters_read_complete_responses(self):
        responses = {
            "openai": {"status": "completed", "output": [{"content": [{"type": "output_text", "text": "ok"}]}]},
            "claude": {"stop_reason": "end_turn", "content": [{"type": "text", "text": "ok"}]},
            "openrouter": {"choices": [{"finish_reason": "stop", "message": {"content": "ok"}}]},
        }
        for name, body in responses.items():
            with self.subTest(provider=name):
                body["usage"] = ({"prompt_tokens": 100, "completion_tokens": 20} if name == "openrouter"
                                 else {"input_tokens": 100, "output_tokens": 20})
                adapter, config, requests = self.api(httpx.Response(200, json=body), name)
                reply = adapter(config, "prompt", 1)
                self.assertEqual(reply.text, "ok")
                self.assertEqual((reply.input_tokens, reply.output_tokens), (100, 20))
                self.assertEqual(len(requests), 1)
                if name == "openrouter":
                    payload = json.loads(requests[0].content)
                    self.assertFalse(payload["provider"]["allow_fallbacks"])
                    self.assertEqual(payload["reasoning"], {"effort": config.reasoning})
                    self.assertEqual(payload["max_tokens"], config.output_tokens)

    @patch.dict(os.environ, {"OPENAI_API_KEY": "test", "OPENROUTER_API_KEY": "test"})
    def test_error_classification_and_incomplete_success(self):
        for status, body, name, retry, failover in [
            (429, {"error": {"code": "insufficient_quota"}}, "openai", True, True),
            (429, {"error": {"code": "rate_limit_exceeded"}}, "openai", True, True),
            (503, {}, "openai", True, True),
            (401, {}, "openai", True, True),
            (402, {}, "openrouter", True, True),
            (404, {"error": {"code": "model_not_found"}}, "openai", True, True),
            (400, {"error": {"message": "Invalid model ID"}}, "openrouter", True, True),
            (400, {"error": {"message": "The selected model is not supported"}}, "openai", True, True),
            (400, {"error": {"message": "Invalid messages parameter"}}, "openai", False, False),
            (400, {"error": {"code": "content_policy_violation"}}, "openai", False, False),
            (400, {"error": {"code": "content_filter"}}, "openai", False, False),
            (403, {"error": {"message": "Moderation flag"}}, "openrouter", False, False),
            (200, {"error": {"code": 503}}, "openrouter", True, True),
            (200, {"choices": [{"finish_reason": "length"}]}, "openrouter", False, False),
            (200, {"status": "incomplete"}, "openai", False, False),
        ]:
            with self.subTest(body=body):
                adapter, config, _ = self.api(httpx.Response(status, json=body), name)
                with self.assertRaises(ProviderError) as raised:
                    adapter(config, "prompt", 1)
                self.assertEqual((raised.exception.retry, raised.exception.failover), (retry, failover))
                self.assertEqual(raised.exception.http_status, status)

    @patch.dict(os.environ, {'ANTHROPIC_API_KEY': 'fixture-anthropic-key'})
    def test_anthropic_spend_limit_retries_but_refusal_does_not(self):
        for body, retry in [
            ({'error': {'type': 'invalid_request_error', 'message': 'Your credit balance is too low.'}}, True),
            ({'stop_reason': 'refusal', 'content': []}, False),
        ]:
            adapter, config, _ = self.api(httpx.Response(400 if retry else 200, json=body), 'claude')
            with self.assertRaises(ProviderError) as error:
                adapter(config, 'prompt', 1)
            self.assertEqual(error.exception.retry, retry)
            self.assertEqual(error.exception.failover, retry)

    @patch.dict(os.environ, {'OPENROUTER_API_KEY': 'fixture-openrouter-key'})
    def test_openrouter_choice_errors_retry_and_keep_generation_id(self):
        for kind, code, expected_calls in [('provider_unavailable', 502, 2), ('refusal', 403, 1)]:
            with self.subTest(kind=kind):
                adapter, config, requests = self.api(httpx.Response(200, json={
                    'id': 'gen-failed',
                    'choices': [{'finish_reason': 'error', 'message': {'content': 'partial'},
                                 'error': {'code': code, 'message': 'Generation failed',
                                           'metadata': {'error_type': kind}}}],
                }), 'openrouter')
                translator = Translator(config, cache=self.cache, adapter=adapter, sleep=lambda _: None)
                with self.assertRaises(ProviderError):
                    translator.translate({}, str)
                self.assertEqual(len(requests), expected_calls)
                for event in translator.attempts:
                    self.assertEqual(event['request_id'], 'gen-failed')
                    self.assertEqual(event['http_status'], 200)
                    self.assertEqual(event['provider_code'], kind)
                self.assertEqual(list(self.cache.iterdir()), [])

    @patch.dict(os.environ, {'OPENAI_API_KEY': 'fixture-openai-key'})
    def test_failed_openai_response_retries_transient_errors(self):
        for code, expected_calls in [('server_error', 2), ('rate_limit_exceeded', 2), ('invalid_prompt', 1)]:
            with self.subTest(code=code):
                adapter, _, requests = self.api(httpx.Response(200, json={
                    'id': 'resp-failed', 'status': 'failed',
                    'error': {'code': code, 'message': 'Generation failed'},
                }))
                translator = self.translator(adapter)
                with self.assertRaises(ProviderError):
                    translator.translate({}, str)
                self.assertEqual(len(requests), expected_calls)
                self.assertEqual(translator.attempts[-1]['request_id'], 'resp-failed')
                self.assertEqual(translator.attempts[-1]['provider_code'], code)

    @patch.dict(os.environ, {'OPENAI_API_KEY': 'fixture-secret-key'})
    def test_error_details_are_recorded_without_api_keys_or_response_body(self):
        adapter, config, _ = self.api(httpx.Response(401, headers={'x-request-id': 'request-42'}, json={
            'error': {'code': 'invalid_api_key', 'message': 'Invalid key fixture-secret-key and sk-partial***123.\nRetry.'},
            'private_body': 'must-not-log',
        }))
        translator = self.translator(adapter)
        output = io.StringIO()
        with redirect_stderr(output), self.assertRaises(ProviderError):
            translator.translate({}, str)
        self.assertEqual(translator.calls, 2)
        for text in (output.getvalue(), json.dumps(translator.attempts)):
            self.assertNotIn('fixture-secret-key', text)
            self.assertNotIn('sk-partial', text)
            self.assertNotIn('must-not-log', text)
            self.assertIn('request-42', text)
            self.assertIn('invalid_api_key', text)
            self.assertIn('[REDACTED]', text)


if __name__ == "__main__":
    unittest.main()
