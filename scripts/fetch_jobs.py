#!/usr/bin/env python3
"""Fetch current actuarial job openings from public job-board APIs into data/careers/jobs.json.

Runs daily in GitHub Actions (.github/workflows/jobs.yml) and can be run by hand:
    python3 scripts/fetch_jobs.py
Standard library only. Sources are listed in data/careers/job-sources.json. Every source is an official
public posting API that needs no key or sign-up (Greenhouse, Lever, Ashby, SmartRecruiters). A source that
fails is reported and skipped; the previous jobs for it are kept so one outage doesn't empty the list.
"""
import json, re, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / 'data' / 'careers' / 'job-sources.json'
OUT = ROOT / 'data' / 'careers' / 'jobs.json'
UA = {'User-Agent': 'OpenActuary job feed (free student learning site; reads public job boards once a day)'}

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
        return json.load(r)

def iso(v):
    """Normalize ISO strings or epoch milliseconds to an ISO-8601 UTC string."""
    if v is None or v == '': return None
    if isinstance(v, (int, float)): return datetime.fromtimestamp(v / 1000, timezone.utc).isoformat(timespec='seconds')
    try: return datetime.fromisoformat(str(v).replace('Z', '+00:00')).astimezone(timezone.utc).isoformat(timespec='seconds')
    except ValueError: return None

def greenhouse(t):
    for j in get(f'https://boards-api.greenhouse.io/v1/boards/{t}/jobs').get('jobs', []):
        yield j['title'], (j.get('location') or {}).get('name', ''), j['absolute_url'], iso(j.get('first_published') or j.get('updated_at'))

def lever(t):
    for j in get(f'https://api.lever.co/v0/postings/{t}?mode=json'):
        c = j.get('categories') or {}
        yield j['text'], c.get('location', ''), j['hostedUrl'], iso(j.get('createdAt'))

def ashby(t):
    for j in get(f'https://api.ashbyhq.com/posting-api/job-board/{t}').get('jobs', []):
        if j.get('isListed') is False: continue
        loc = j.get('location') or ''
        if j.get('isRemote') and 'remote' not in loc.lower(): loc = (loc + ' (remote)').strip()
        yield j['title'], loc, j['jobUrl'], iso(j.get('publishedAt'))

def smartrecruiters(t):
    off = 0
    while True:
        d = get(f'https://api.smartrecruiters.com/v1/companies/{t}/postings?limit=100&offset={off}')
        for j in d.get('content', []):
            loc = (j.get('location') or {}).get('fullLocation', '')
            yield j['name'], loc, f"https://jobs.smartrecruiters.com/{t}/{j['id']}", iso(j.get('releasedDate'))
        off += 100
        if off >= d.get('totalFound', 0) or off > 1000: break

FETCH = {'greenhouse': greenhouse, 'lever': lever, 'ashby': ashby, 'smartrecruiters': smartrecruiters}
ENTRY = re.compile(r'\b(intern|internship|co-?op|entry|graduate|new grad|analyst i\b|analyst 1\b|assistant|student|rotational|development program|early career|actuarial associate|actuarial analyst)\b', re.I)
SENIOR = re.compile(r'\b(senior|sr\.?|lead|manager|director|head|vp|vice president|chief|principal|staff|fellow|fsa|fcas|associate actuary)\b', re.I)
US = re.compile(r'(united states|\busa\b|\bu\.s\.|remote[ -]+us\b|,\s?[A-Z]{2}\b|new york|chicago|boston|san francisco|austin|denver|atlanta|seattle|columbus|nashville|birmingham|milwaukee|hartford)', re.I)
INTL = re.compile(r'\b(uk|united kingdom|london|paris|france|belgium|eu|europe|spain|germany|tlv|tel aviv|israel|canada|toronto|india|tokyo|japan|singapore|australia|any location)\b', re.I)

def tag(title, loc, default_region):
    tags = []
    if re.search(r'\bintern', title, re.I): tags.append('internship')
    elif ENTRY.search(title) and not SENIOR.search(title): tags.append('entry')
    if re.search(r'remote|work from home|anywhere', loc, re.I): tags.append('remote')
    region = 'intl' if INTL.search(loc) else 'us' if US.search(loc) else default_region
    tags.append(region)
    return tags

def main():
    cfg = json.loads(SOURCES.read_text())
    kw = re.compile(cfg['keywords'], re.I)
    old = json.loads(OUT.read_text()) if OUT.exists() else {'jobs': []}
    jobs, report = [], []
    for s in cfg['sources']:
        try:
            found = [(t, l, u, p) for t, l, u, p in FETCH[s['ats']](s['token']) if kw.search(t)]
            jobs += [{'title': t.strip(), 'company': s['company'], 'line': s['line'], 'location': (l or '').strip(), 'url': u,
                      'posted': p, 'tags': tag(t, l or '', s.get('region', 'us'))} for t, l, u, p in found]
            report.append({'company': s['company'], 'ok': True, 'count': len(found)})
        except Exception as e:  # keep yesterday's postings for this company
            kept = [j for j in old.get('jobs', []) if j.get('company') == s['company']]
            jobs += kept
            report.append({'company': s['company'], 'ok': False, 'count': len(kept), 'error': type(e).__name__})
            print(f"warning: {s['company']} ({s['ats']}/{s['token']}): {e}", file=sys.stderr)
        time.sleep(0.3)
    seen, uniq = set(), []
    for j in jobs:
        if j['url'] in seen: continue
        seen.add(j['url']); uniq.append(j)
    uniq.sort(key=lambda j: j.get('posted') or '', reverse=True)
    out = {'fetchedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'sources': report, 'jobs': uniq}
    # Only rewrite the file when the postings changed, so the daily job doesn't commit noise.
    if old.get('jobs') == uniq and old.get('sources') == report and OUT.exists():
        print(f'No change ({len(uniq)} postings).'); return
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
    print(f'Wrote {len(uniq)} postings from {sum(r["ok"] for r in report)}/{len(report)} sources.')

if __name__ == '__main__':
    main()
