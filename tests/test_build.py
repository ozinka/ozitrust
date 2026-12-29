import json
import re
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4

from build import ROOT, build, validate


def sample():
    return json.loads((ROOT / 'AGENTS.md').read_text(encoding='utf8').split('```json')[1].split('```')[0])


def fixture(root):
    folder = root / 'reviews'
    folder.mkdir()
    r = sample()
    (folder / 'first.json').write_text(json.dumps(r))
    r.update(previous_id=r['id'], id=str(uuid4()), reviewed_at='2026-02-01T10:00:00Z')
    r['target']['version'] = 'v2'
    r['project']['description'] = '</script><img src=x onerror=alert(1)>'
    (folder / 'second.json').write_text(json.dumps(r))
    build(root)


class CatalogTests(unittest.TestCase):
    def test_english_repository(self):
        paths = set(ROOT.glob('*.md')) | set(ROOT.glob('*.json'))
        for folder in ('docs', 'portal', 'reviews', '.agents/skills', 'site', 'tests'):
            paths.update((ROOT / folder).rglob('*'))
        paths.add(ROOT / 'build.py')
        for path in sorted(paths):
            if path.suffix not in {'.md', '.yaml', '.json', '.js', '.css', '.html', '.py'}:
                continue
            with self.subTest(path=str(path.relative_to(ROOT))):
                text = path.read_text(encoding='utf8')
                if path.suffix == '.json':
                    text = json.dumps(json.loads(text), ensure_ascii=False)
                self.assertIsNone(re.search(r'[\u0400-\u04ff]', text), 'Unexpected Cyrillic text')

    def test_english_portal(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            html = (root / 'site/index.html').read_text(encoding='utf8')
            self.assertIn('<html lang="en">', html)
            self.assertIn('Project catalog', html)
            self.assertNotIn('{{ui.', html)
            labels = json.loads((ROOT / 'portal/en.json').read_text(encoding='utf8'))
            script = (ROOT / 'portal/app.js').read_text(encoding='utf8')
            self.assertFalse(set(re.findall(r'\bui\.(\w+)', script)) - labels.keys())

    def test_solutions(self):
        item = dict(id='example', name='</script><img>', type='service',
                    updated_at='2026-12-29', tags=['UI'], summary='{{records}}',
                    use_cases=['Search'], idea='Compare', limitations='Demo',
                    links={'home': 'https://example.org/'})
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / 'solutions.json'
            path.write_text(json.dumps([item]))
            build(root)
            html = (root / 'site/index.html').read_text(encoding='utf8')
            self.assertNotIn('</script><img>', html)
            data = html.split('id="solution-data">')[1].split('</script>')[0]
            self.assertEqual(json.loads(data), [item])
            for invalid in ([item, item], [item | dict(links={'bad':'javascript:alert(1)'})],
                            [item | dict(tags='UI')], [item | dict(use_cases=[])]):
                path.write_text(json.dumps(invalid))
                with self.assertRaises(ValueError):
                    build(root)

    def test_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            html = (root / 'site/index.html').read_text(encoding='utf8')
            self.assertNotIn('</script><img', html)
            self.assertLess(html.index('"v2"'), html.index('"v1.0.0"'))
            (root / 'reviews/duplicate.json').write_text(json.dumps(sample()))
            with self.assertRaises(SystemExit):
                build(root)
            self.assertEqual(html, (root / 'site/index.html').read_text(encoding='utf8'))

    def test_project_overview(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            def overviews():
                html = (root / 'site/index.html').read_text(encoding='utf8')
                data = html.split('id="data">')[1].split('</script>')[0]
                return [r['project']['overview'] for r in json.loads(data)]
            self.assertEqual(len(set(overviews())), 1)
            (root / 'projects.json').write_text('{"example/demo":"Project overview"}')
            build(root)
            self.assertEqual(overviews(), ['Project overview'] * 2)

    def test_direct_repository_content(self):
        r = sample()
        r.update(coverage='complete', risk='low', recommendation='install')
        r['target'].update(channel='repository', scope='docs/', provenance='na', artifact=None)
        for c in r['checks']:
            c['status'] = 'na' if c['area'] == 'artifact' else 'pass'
        validate(r)
        for channel in ('source', 'github-release'):
            r['target']['channel'] = channel
            with self.assertRaises(ValueError):
                validate(r)

    def test_validation(self):
        for change in (dict(recommendation='install'), dict(checks=[]),
                       dict(links={'release':'javascript:alert(1)'}), dict(links={})):
            with self.assertRaises(ValueError):
                validate(sample() | change)
