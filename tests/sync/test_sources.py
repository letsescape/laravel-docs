import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from content_sync.common import SyncError
from content_sync.sources import HttpSource, collect_events, collect_git, rss_records
from content_sync.targets import Target


def page(props):
    return ('<html><script type="application/json" data-page="app">' + json.dumps({"props": props}) + '</script></html>').encode()


class SourcesTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)

    def http(self, handler, **kwargs):
        source = HttpSource(Path(self.directory.name), transport=httpx.MockTransport(handler), **kwargs)
        self.addCleanup(source.close)
        return source

    def test_304_uses_integrity_checked_body(self):
        calls = []
        def handler(request):
            calls.append(request)
            return httpx.Response(304) if 'if-none-match' in request.headers else httpx.Response(200, content=b'body', headers={'ETag': 'v1'})
        source = self.http(handler)
        self.assertEqual(source.get('https://laravel.com/feed')[0], b'body')
        self.assertEqual(source.get('https://laravel.com/feed')[0], b'body')
        self.assertEqual(calls[1].headers['if-none-match'], 'v1')
        cached = next(Path(self.directory.name).glob('*.json'))
        data = json.loads(cached.read_text());data['body'] = 'YmFk';cached.write_text(json.dumps(data))
        self.assertEqual(source.get('https://laravel.com/feed')[0], b'body')
        self.assertNotIn('if-none-match', calls[2].headers)

    def test_http_error_and_limit_do_not_become_empty_success(self):
        for response in [httpx.Response(403), httpx.Response(200, content=b'oversized')]:
            source = self.http(lambda _: response, max_bytes=2)
            with self.assertRaises(SyncError):
                source.get('https://laravel.com/feed')

    def test_rss_opaque_guid_and_dates(self):
        raw = b'''<rss version="2.0"><channel><item><guid isPermaLink="false">opaque:id?part</guid><title>Title</title><link>https://laravel.com/blog/test?x=1</link><author>Author</author><pubDate>Thu, 03 Dec 2026 09:00:00 +0900</pubDate></item></channel></rss>'''
        row = rss_records(raw)[0]
        self.assertEqual(row['id'], 'opaque:id?part')
        self.assertEqual(row['publishedAt'], '2026-12-03T00:00:00+00:00')
        with self.assertRaises(SyncError):
            rss_records(raw.replace(b'Thu, 03 Dec 2026 09:00:00 +0900', b'unknown'))
        with self.assertRaises(SyncError):
            rss_records(b'<!DOCTYPE rss [<!ENTITY test "attack">]><rss><channel>&test;</channel></rss>')

    def test_event_uses_source_venue_name(self):
        row = {'id': 1, 'display_title': 'Meetup', 'start_date': '2026-12-09', 'is_multi_day': False,
               'event_location': 'Liip AG, Limmatstrasse 183, 8005 Zürich, Switzerland',
               'venue_name': 'Liip AG', 'event_type_name': 'Laravel Meetup', 'rsvp_url': 'https://luma.com/event'}
        source = self.http(lambda _: httpx.Response(200, content=page({'events': {'data': [row],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 1}, 'links': {'next': None}}})))
        self.assertEqual(collect_events(source, 'https://laravel.com/community')[0][0]['location'], 'Liip AG')
        row['venue_name'] = '   '
        source = self.http(lambda _: httpx.Response(200, content=page({'events': {'data': [row],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 1}, 'links': {'next': None}}})))
        self.assertEqual(collect_events(source, 'https://laravel.com/community')[0][0]['location'], row['event_location'])

    def test_event_pagination_and_multi_day_end(self):
        def response(number, total=2):
            return page({'events': {'data': [{'id': number, 'display_title': 'Laracon', 'start_date': '2026-12-01T00:00:00Z', 'end_date': '2026-12-04T00:00:00Z', 'is_multi_day': True, 'event_location': 'Tokyo', 'event_type_name': 'Conference', 'rsvp_url': 'https://laracon.example/'}], 'meta': {'current_page': number, 'last_page': 2, 'total': total}, 'links': {'next': 'https://laravel.com/community?page=2' if number == 1 else None}}})
        source = self.http(lambda req: httpx.Response(200, content=response(2 if req.url.query else 1)))
        records, evidence = collect_events(source, 'https://laravel.com/community')
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0]['endDate'], '2026-12-04')
        self.assertEqual(evidence['pages'], 2)
        broken = self.http(lambda req: httpx.Response(200, content=response(1)))
        with self.assertRaises(SyncError):
            collect_events(broken, 'https://laravel.com/community')

    def test_event_pagination_rejects_inconsistent_metadata_duplicates_and_missing_pages(self):
        row = {'id': 1, 'display_title': 'Event', 'start_date': '2026-12-01', 'end_date': '2026-12-02',
               'event_location': 'Tokyo', 'event_type_name': 'Conference', 'rsvp_url': 'https://laravel.com/event'}
        for defect in ('last_page_changed', 'total_changed', 'duplicate', 'missing', 'foreign', 'boolean_page'):
            def handler(request):
                number = 2 if request.url.query else 1
                last = 1 if defect == 'last_page_changed' and number == 1 else 2
                total = 3 if defect == 'total_changed' and number == 2 else 2
                next_url = 'https://laravel.com/community?page=2' if number == 1 else None
                if defect == 'missing': next_url = None
                if defect == 'foreign': next_url = 'https://example.com/page=2'
                current = True if defect == 'boolean_page' and number == 1 else number
                data = [{**row, 'id': 1 if defect == 'duplicate' else number}]
                return httpx.Response(200, content=page({'events': {'data': data,
                    'meta': {'current_page': current, 'last_page': last, 'total': total}, 'links': {'next': next_url}}}))
            with self.subTest(defect=defect), self.assertRaises(SyncError):
                collect_events(self.http(handler), 'https://laravel.com/community')
        empty = self.http(lambda _: httpx.Response(200, content=page({'events': {'data': [],
            'meta': {'current_page': 1, 'last_page': 1, 'total': 0}, 'links': {'next': None}}})))
        self.assertEqual(collect_events(empty, 'https://laravel.com/community')[0], [])

    def test_git_collection_pins_ref_and_keeps_assets_and_license(self):
        root = Path(self.directory.name)
        upstream = root / 'upstream';upstream.mkdir()
        env = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
        def git(*args):
            return subprocess.run(['git', '-c', 'user.name=Test', '-c', 'user.email=test@example.com', *args],
                cwd=upstream, env=env, capture_output=True, text=True, check=True).stdout.strip()
        git('init', '-b', 'main')
        (upstream / 'docs').mkdir()
        (upstream / 'docs/documentation.md').write_text('- [Guide](guide.md)\n')
        (upstream / 'docs/guide.md').write_text('# Guide\n')
        (upstream / 'docs/image.svg').write_text('<svg/>')
        (upstream / 'LICENSE').write_text('MIT License\n')
        (upstream / 'unrelated.md').write_text('outside docs')
        git('add', '.');git('commit', '-m', 'fixture')
        git('config', 'uploadpack.allowFilter', 'true')
        git('config', 'uploadpack.allowAnySHA1InWant', 'true')
        target = Target('docs.rust', 'documents', repository=upstream.as_uri(), source_root='docs', versions=('main',))
        trace = root / 'trace.jsonl'
        caller = root / 'caller'
        git('init', str(caller))
        git('-C', str(caller), 'remote', 'add', 'origin', 'https://example.invalid/caller')
        config = caller / '.git/config'
        original = config.read_bytes()
        with patch.dict(os.environ, {'GIT_TRACE2_EVENT': str(trace), 'GIT_DIR': str(caller / '.git'),
                                     'GIT_INDEX_FILE': str(caller / '.git/index')}):
            snapshot = collect_git(target, 'main', root / 'cache')
        self.assertEqual(config.read_bytes(), original)
        self.assertFalse((caller / '.git/FETCH_HEAD').exists())
        fetches = [event for line in trace.read_text().splitlines()
                   if (event := json.loads(line)).get('event') == 'start' and 'fetch' in event.get('argv', [])]
        self.assertEqual(len(fetches), 2)
        self.assertEqual(snapshot.revision, git('rev-parse', 'HEAD'))
        self.assertEqual(set(snapshot.files), {'documentation.md', 'guide.md', 'image.svg', 'license.md'})
        trace.write_text('')
        with patch.dict(os.environ, {'GIT_TRACE2_EVENT': str(trace)}):
            cached = collect_git(target, 'main', root / 'cache')
        self.assertEqual(cached.files, snapshot.files)
        fetches = [event for line in trace.read_text().splitlines()
                   if (event := json.loads(line)).get('event') == 'start' and 'fetch' in event.get('argv', [])]
        self.assertEqual(len(fetches), 1)
        objects = subprocess.run(['git', '-C', str(root / 'cache/rust/main'), 'rev-list',
                                  '--objects', '--missing=print', snapshot.revision],
                                 env=env, check=True, capture_output=True, text=True).stdout
        self.assertIn('?' + git('rev-parse', 'HEAD:unrelated.md'), objects)
        with self.assertRaises(SyncError): collect_git(target, 'missing', root / 'cache')
        git('mv', 'LICENSE', 'LICENSE.md')
        git('commit', '-m', 'license with markdown extension')
        self.assertEqual(collect_git(target, 'main', root / 'cache').files, snapshot.files)
        (upstream / 'docs/guide.md').unlink()
        git('add', '.');git('commit', '-m', 'index, license and image only')
        with self.assertRaises(SyncError) as error:
            collect_git(target, 'main', root / 'cache')
        self.assertEqual(error.exception.code, 'source_incomplete')
        (upstream / 'docs/README.md').write_text('# Repository\n')
        (upstream / 'docs/_partial.md').write_text('Shared snippet\n')
        (upstream / 'docs/origin').mkdir()
        (upstream / 'docs/origin/guide.md').write_text('# Source copy\n')
        git('add', '.');git('commit', '-m', 'no publishable chapters')
        with self.assertRaises(SyncError) as error:
            collect_git(target, 'main', root / 'cache')
        self.assertEqual(error.exception.code, 'source_incomplete')
        (upstream / 'docs/link.md').symlink_to('guide.md')
        git('add', '.');git('commit', '-m', 'symlink fixture')
        with self.assertRaises(SyncError) as error:
            collect_git(target, 'main', root / 'cache')
        self.assertEqual(error.exception.code, 'source_symlink')



if __name__ == '__main__':
    unittest.main()
