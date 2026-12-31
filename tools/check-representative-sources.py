#!/usr/bin/env python3
"""Offline reconciliation of published source paths and an optional private audit register.

No requests, contact verification, register writes or personal-data ingestion.
"""
import argparse
from collections import Counter
from datetime import date
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
KINDS = ('advanced_directory', 'quick_local', 'maine_pilot', 'public_office_candidate')
LEVEL_NAMES = {'Local': 'local', 'State / provincial': 'state', 'Regional': 'regional', 'National': 'national', 'Global': 'global'}
COUNT_KEYS = dict(zip(KINDS, ('advanced_directory_rows', 'quick_routes', 'maine_pilot_links', 'public_office_candidates')))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def secure_url(url):
    parsed = urlsplit(url)
    require(parsed.scheme == 'https' and parsed.hostname and not parsed.username and not parsed.password,
            'Expected public HTTPS source URL')
    return parsed.hostname


def identity(kind, url, label, countries=(), levels=()):
    return (kind, url, ' '.join(label.split()), tuple(sorted(countries)), tuple(sorted(levels)))


class FinderSources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.quick_regions = []
        self.row = None
        self.anchor = None
        self.maine = False
        self.details_depth = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'details':
            if a.get('id') == 'maine-pilot':
                require(not self.maine, 'Duplicate Maine pilot section')
                self.maine = True
                self.details_depth = 1
            elif self.maine:
                self.details_depth += 1
        if tag == 'li' and ('data-directory' in a or 'data-quick-country' in a):
            require(self.row is None, 'Nested directory rows')
            quick = 'data-quick-country' in a
            self.row = ('quick_local' if quick else 'advanced_directory',
                        a.get('data-quick-country' if quick else 'data-countries', '').split(),
                        ['local'] if quick else a.get('data-levels', '').split())
            require(self.row[1] and self.row[2], 'Missing directory country or level')
            self.first = True
            if quick:
                self.quick_regions.append((self.row[1][0], a.get('data-quick-region', ''), a.get('data-region-label', '')))
        if tag == 'a' and (self.maine or (self.row and self.first)):
            url = a.get('href', '')
            secure_url(url)
            require(a.get('referrerpolicy') == 'no-referrer', 'Missing source no-referrer policy')
            self.anchor = [url, []]
            if self.row:
                self.first = False

    def handle_data(self, text):
        if self.anchor:
            self.anchor[1].append(text)

    def handle_endtag(self, tag):
        if tag == 'a' and self.anchor:
            url, parts = self.anchor
            label = ''.join(parts)
            if self.maine:
                self.rows.append(identity('maine_pilot', url, label))
            else:
                kind, countries, levels = self.row
                self.rows.append(identity(kind, url, label, countries, levels))
            self.anchor = None
        if tag == 'li' and self.row:
            require(not self.first, 'Directory row has no source link')
            self.row = None
        if tag == 'details' and self.maine:
            self.details_depth -= 1
            if self.details_depth == 0:
                self.maine = False


def site_sources(html, contacts):
    parser = FinderSources()
    parser.feed(html)
    require(not parser.row and not parser.anchor and not parser.maine, 'Unclosed source markup')
    rows = parser.rows
    # Use only the latest candidate source; historic events remain in the public contact history.
    for contact in contacts['records']:
        latest = contact['events'][-1]
        secure_url(latest['source_url'])
        rows.append(identity('public_office_candidate', latest['source_url'], contact['role'],
                             [contact['country_code']], [LEVEL_NAMES[contact['level']]]))
    require(len(rows) == len(set(rows)), 'Duplicate published source use')
    advanced = {(url, country) for k,url,_,countries,levels in rows if k == 'advanced_directory' and 'local' in levels for country in countries}
    for k,url,_,countries,_ in rows:
        if k == 'quick_local':
            require(len(countries) == 1 and (url, countries[0]) in advanced, 'Quick local path lacks matching advanced local source')
    for country, region, label in parser.quick_regions:
        require(bool(region) == bool(label), 'Incomplete explicit area label')
    return rows


def coverage(rows):
    counts = Counter(row[0] for row in rows)
    return {**{COUNT_KEYS[k]: counts[k] for k in KINDS}, 'unique_sources': len({row[1] for row in rows})}


def check_register(rows, register, root):
    require(register['schema_version'] == 1, 'Unsupported source register format')
    active = register['sources']
    urls = {source['url'] for source in active}
    require(len(active) == len(urls), 'Duplicate active URL')
    declared = []
    for source in active:
        url = source['url']
        require(secure_url(url) == source['authority_host'], 'Source authority host mismatch')
        require(source['id'] == 'src-' + hashlib.sha256(url.encode()).hexdigest()[:12], 'Source identity mismatch')
        for field in ('provenance_method', 'historical_status', 'source_commit', 'evidence'):
            require(bool(source[field]), f'Missing {field} for source {source["id"]}')
        require(date.fromisoformat(source['next_due']) >= date.fromisoformat(source['first_registered']), 'Invalid review schedule')
        for evidence in source['evidence']:
            doc = (root / evidence['document']).resolve()
            require(doc.is_relative_to(root.resolve()) and doc.is_file(), 'Invalid evidence document')
            lines = doc.read_text().splitlines()
            indexes = evidence['lines']
            require(indexes and all(isinstance(i, int) and 1 <= i <= len(lines) for i in indexes), 'Invalid source evidence line')
            require(any(url in lines[i-1] for i in indexes), f'Exact URL absent from evidence: {source["id"]}')
        for use in source['uses']:
            require(use['kind'] in KINDS, 'Unknown source use')
            # Maine pilot has no filter scope: its register may record explanatory scope separately.
            countries, levels = ((), ()) if use['kind'] == 'maine_pilot' else (use.get('countries', ()), use.get('levels', ()))
            if use['kind'] == 'public_office_candidate':
                levels = [LEVEL_NAMES.get(level, level) for level in levels]
            declared.append(identity(use['kind'], url, use['label'], countries, levels))
    require(len(declared) == len(set(declared)), 'Duplicate registered source use')
    missing, extra = set(rows) - set(declared), set(declared) - set(rows)
    require(not missing and not extra, f'Published/registered use mismatch: {len(missing)} missing, {len(extra)} extra')
    require(coverage(rows) == register['coverage'], 'Source coverage counters disagree')
    withheld = {s['url'] for s in register['discovery_candidates']}
    require(len(withheld) == len(register['discovery_candidates']), 'Duplicate discovery candidate URL')
    require(not urls & withheld, 'Candidate also published as active')
    queue = register['queued_discovery']
    require(len({q['url'] for q in queue}) == len(queue), 'Duplicate queued URL')
    pending = [q for q in queue if q['status'] == 'queued_index_only_not_verified']
    require(not {q['url'] for q in pending} & (urls | withheld), 'Unattempted queue overlaps active or attempted inventory')
    return {'active_sources': len(urls), 'nonactive_candidates': len(withheld), 'pending_index_only': len(pending)}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--register', type=Path, help='Optional local private JSON; never committed or published')
    args = cli.parse_args()
    rows = site_sources((ROOT / 'find-representatives.html').read_text(),
                        json.loads((ROOT / 'assets/official-contact-history-v1.json').read_text()))
    report = coverage(rows)
    require(all(report[key] > 0 for key in COUNT_KEYS.values()), 'A published source category is empty')
    if args.register:
        report.update(check_register(rows, json.loads(args.register.read_text()), ROOT))
    report['network_requests'] = 0
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
