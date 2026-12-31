"""Build the offline OziTrust catalog with Python 3.10+."""
import base64
import json
import re
from html import escape
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID

ROOT = Path(__file__).resolve().parent
AREAS = {'repository', 'source', 'dependencies', 'pipeline', 'artifact'}


def require(ok, field):
    if not ok:
        raise ValueError(f'Invalid {field}')


def strings(values):
    return isinstance(values, list) and all(isinstance(s, str) for s in values)


def validate(r):
    require(r['schema_version'] == 1, 'schema_version')
    require(str(UUID(r['id'])) == r['id'], 'id')
    datetime.strptime(r['reviewed_at'], '%Y-%m-%dT%H:%M:%SZ')
    p, t = r['project'], r['target']
    require(re.fullmatch(r'[\w.-]+/[\w.-]+', p['repository']), 'repository')
    require(strings([p['name'], p['description'], p['category'], r['model'], r['summary']]), 'metadata')
    require(strings(p['tags']) and strings(r['gaps']) and strings(r['conditions']), 'lists')
    for key in ('version', 'commit', 'channel', 'os', 'arch', 'artifact', 'sha256'):
        require(t[key] is None or isinstance(t[key], str), key)
    for key in ('changes', 'previous_id'):
        require(r[key] is None or isinstance(r[key], str), key)
    if t['sha256'] is not None:
        require(re.fullmatch('[a-f0-9]{64}', t['sha256']), 'sha256')
    require(t['provenance'] in ('verified', 'unverified', 'mismatch', 'na'), 'provenance')
    require(r['coverage'] in ('complete', 'partial'), 'coverage')
    require(r['risk'] in ('low', 'medium', 'high', 'unknown'), 'risk')
    for url in r['links'].values():
        u = urlsplit(url)
        require(u.scheme in ('http', 'https') and u.hostname and not u.username, 'URL')
    require(sorted(c['area'] for c in r['checks']) == sorted(AREAS), 'checks')
    for c in r['checks']:
        require(c['status'] in ('pass', 'unknown', 'concern', 'na') and isinstance(c['result'], str), 'check')
    for f in r['findings']:
        require(f['area'] in AREAS and f['severity'] in ('low', 'medium', 'high') and f['refs'], 'finding')
        require(strings([f['observation'], f['impact'], f['mitigation']]), 'finding details')
    binaries = r.get('binaries', [])
    require(isinstance(binaries, list), 'binaries')
    for binary in binaries:
        require(strings([binary['path'], binary['sha256'], binary['result']])
                and re.fullmatch('[a-f0-9]{64}', binary['sha256']), 'binary')
    for item in r['checks'] + r['findings'] + binaries:
        require(strings(item['refs']) and set(item['refs']) <= r['links'].keys(), 'refs')
    rec = r['recommendation']
    require(rec in ('avoid', 'insufficient_evidence', 'conditional', 'install'), 'recommendation')
    if r['risk'] == 'high' or t['provenance'] == 'mismatch':
        require(rec == 'avoid', 'risk decision')
    direct = t['channel'] == 'repository'
    if direct:
        require(t['artifact'] is None and t['sha256'] is None and t['provenance'] == 'na'
                and isinstance(t.get('scope'), str) and t['scope'].strip()
                and re.fullmatch('[a-f0-9]{40}', t['commit'] or ''), 'repository scope')
        require(all(c['status'] == 'na' for c in r['checks'] if c['area'] == 'artifact'),
                'repository artifact')
    if rec in ('install', 'conditional'):
        evidence = {c['area']: c['status'] for c in r['checks']}
        if direct:
            require(all(evidence[k] in ('pass', 'concern') for k in ('repository', 'source')),
                    'repository evidence')
        else:
            require(t['channel'] != 'source' and t['artifact'] and t['sha256'] and t['commit']
                    and t['provenance'] == 'verified' and evidence['artifact'] == 'pass',
                    'artifact evidence')
        require(r['coverage'] == 'complete' and r['risk'] != 'unknown'
                and all(c['status'] != 'unknown' for c in r['checks']), 'installation evidence')
        require(bool(r['conditions']) if rec == 'conditional' else
                r['risk'] == 'low' and not r['conditions'], 'conditions')


def load_solutions(root):
    path = root / 'solutions.json'
    items = json.loads(path.read_text(encoding='utf8')) if path.exists() else []
    require(isinstance(items, list), 'solutions')
    seen = set()
    for item in items:
        require(isinstance(item, dict), 'solution')
        for key in ('id', 'name', 'type', 'summary', 'idea', 'limitations', 'updated_at'):
            require(isinstance(item.get(key), str) and item[key].strip(), key)
        require(re.fullmatch('[a-z0-9-]+', item['id']) and item['id'] not in seen, 'solution id')
        seen.add(item['id'])
        datetime.strptime(item['updated_at'], '%Y-%m-%d')
        for key in ('tags', 'use_cases'):
            require(strings(item.get(key)) and item[key] and all(s.strip() for s in item[key]), key)
        require(isinstance(item.get('links'), dict) and item['links'], 'links')
        for url in item['links'].values():
            require(isinstance(url, str), 'solution URL')
            u = urlsplit(url)
            require(u.scheme in ('http', 'https') and u.hostname and u.username is None, 'solution URL')
    return items


def load_projects(root):
    path = root / 'projects.json'
    cards = json.loads(path.read_text(encoding='utf8')) if path.exists() else {}
    require(isinstance(cards, dict), 'projects')
    for key, card in cards.items():
        require(re.fullmatch(r'[a-z0-9_.-]+/[a-z0-9_.-]+', key), 'project key')
        if isinstance(card, str):
            card = cards[key] = dict(repository=key, description=card)
        require(isinstance(card, dict) and card['repository'].lower() == key, 'repository')
        require(isinstance(card['description'], str) and card['description'].strip(), 'description')
        require(strings(card.get('platforms', [])), 'platforms')
        if 'added' in card:
            datetime.strptime(card['added'], '%Y-%m-%d')
        if 'image' not in card:
            continue
        name = card['image']
        require(re.fullmatch(r'[A-Za-z0-9_-]+[.](png|jpg|jpeg|gif|webp)', name), 'image filename')
        path = root / 'media' / name
        require(path.resolve().parent == root.resolve() / 'media' and path.stat().st_size <= 8_388_608,
                'image location or size')
        data = path.read_bytes()
        fmt = path.suffix[1:].replace('jpg', 'jpeg')
        signatures = {'png': b'\x89PNG\r\n\x1a\n', 'jpeg': b'\xff\xd8\xff',
                      'gif': (b'GIF87a', b'GIF89a'), 'webp': b'RIFF'}
        require(data.startswith(signatures[fmt]) and (fmt != 'webp' or data[8:12] == b'WEBP'), 'image type')
        url = urlsplit(card['source'])
        require(url.scheme == 'https' and url.hostname and url.username is None, 'image source')
        card['image'] = f'data:image/{fmt};base64,' + base64.b64encode(data).decode('ascii')
    return cards


def build(root=ROOT):
    cards = load_projects(root)
    records = {}
    for path in sorted((root / 'reviews').rglob('*.json')):
        try:
            r = json.loads(path.read_text(encoding='utf8'))
            validate(r)
            require(r['id'] not in records, 'duplicate id')
            records[r['id']] = r
        except (ValueError, KeyError, TypeError, AttributeError) as error:
            raise SystemExit(f'{path}: {error}') from error
    rows = sorted(records.values(), key=lambda r: r['reviewed_at'], reverse=True)
    for r in rows:
        project = r['project']
        key = project['repository'].lower()
        card = cards.setdefault(key, dict(repository=project['repository'], description=project['description']))
        project['overview'] = card['description']
        if r['previous_id']:
            prev = records.get(r['previous_id'])
            require(prev and prev['project']['repository'] == r['project']['repository']
                    and prev['reviewed_at'] < r['reviewed_at'], f"previous_id in {r['id']}")
    html = (ROOT / 'portal/index.html').read_text(encoding='utf8')
    for filename in ('style.css', 'app.js'):
        html = html.replace('{{' + filename + '}}', (ROOT / 'portal' / filename).read_text(encoding='utf8'))
    data = json.dumps(rows, ensure_ascii=False, allow_nan=False).replace('<', r'\u003c')
    solutions = json.dumps(load_solutions(root), ensure_ascii=False).replace('<', r'\u003c')
    labels = json.loads((ROOT / 'portal/en.json').read_text(encoding='utf8'))
    payloads = {'projects': json.dumps(cards, ensure_ascii=False).replace('<', r'\u003c'),
                'records': data, 'solutions': solutions,
                'labels': json.dumps(labels, ensure_ascii=False).replace('<', r'\u003c')}

    def render(match):
        key = match[1]
        return escape(labels[key[3:]]) if key.startswith('ui.') else payloads[key]

    html = re.sub(r'{{(records|projects|solutions|labels|ui\.\w+)}}', render, html)
    out = root / 'site/index.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding='utf8')
    print(f'{out} ({len(rows)} reviews)')


if __name__ == '__main__':
    build()
