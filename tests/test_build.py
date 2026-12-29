import json
import tempfile
import unittest
from pathlib import Path
from uuid import uuid4

from build import ROOT, build, validate


def sample():
    return json.loads((ROOT / 'AGENTS.md').read_text().split('```json')[1].split('```')[0])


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
    def test_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            html = (root / 'site/index.html').read_text()
            self.assertNotIn('</script><img', html)
            self.assertLess(html.index('"v2"'), html.index('"v1.0.0"'))
            (root / 'reviews/duplicate.json').write_text(json.dumps(sample()))
            with self.assertRaises(SystemExit):
                build(root)
            self.assertEqual(html, (root / 'site/index.html').read_text())

    def test_project_overview(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            def overviews():
                html = (root / 'site/index.html').read_text()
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
