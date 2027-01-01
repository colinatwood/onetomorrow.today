#!/usr/bin/env python3
"""Offline reconciliation of published source paths and an optional private audit register.

No requests, contact verification, register writes or personal-data ingestion.
"""
import argparse
from collections import Counter
from datetime import date, datetime
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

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
    area_labels = {}
    label_areas = {}
    for country, region, label in parser.quick_regions:
        require(bool(region) == bool(label), 'Incomplete explicit area label')
        if region:
            require(region == region.strip() and region != 'other' and label.strip(), 'Invalid or reserved area selection')
            require(area_labels.setdefault((country, region), label) == label, 'Conflicting area labels')
            require(label_areas.setdefault((country, label.casefold().strip()), region) == region, 'Ambiguous area selection label')
    return rows


class CoverageSources(FinderSources):
    """Read the public country selector without counting aggregate/fallback options."""
    def __init__(self):
        super().__init__()
        self.in_country = False
        self.option = None
        self.country_options = {}

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        a = dict(attrs)
        if tag == 'select' and a.get('id') == 'finderCountry':
            self.in_country = True
        if self.in_country and tag == 'option':
            code = a.get('value')
            require(code is not None and code not in self.country_options, 'Duplicate or missing country selector code')
            self.option = code
            self.country_options[code] = ''

    def handle_data(self, text):
        super().handle_data(text)
        if self.option is not None:
            self.country_options[self.option] += text

    def handle_endtag(self, tag):
        super().handle_endtag(tag)
        if tag == 'option':
            self.option = None
        if tag == 'select':
            self.in_country = False


def jurisdiction_summary(html):
    """Exclusive, reproducible directory-availability categories, never population coverage."""
    parser = CoverageSources()
    parser.feed(html)
    names = {code: ' '.join(label.split()) for code, label in parser.country_options.items()}
    require(names and all(names.values()), 'Missing country selector labels')
    # EU is an aggregate parliamentary option, not a country/local jurisdiction.
    excluded = {'', 'eu', 'other', 'global'}
    named = {code: label for code, label in names.items() if code not in excluded}
    require(all(len(code) == 2 and code.isascii() and code.isalpha() and code.islower() for code in named), 'Invalid named jurisdiction code')
    quick = {code: [] for code in named}
    for code, region, label in parser.quick_regions:
        require(code in quick, 'Local source not represented by named country selector')
        quick[code].append((region, label))
    advanced = {code: set() for code in names}
    for kind, _, _, countries, levels in parser.rows:
        if kind != 'advanced_directory':
            continue
        for code in countries:
            require(code in names, 'Advanced source not represented by country selector')
            advanced[code].update(levels)

    entries = []
    for code, name in sorted(named.items(), key=lambda row: row[1].casefold()):
        local = quick[code]
        broad = sum(not region for region, _ in local)
        scoped = len(local) - broad
        levels = advanced[code]
        if broad and scoped:
            category = 'mixed_local'
        elif broad:
            category = 'broader_local'
        elif scoped:
            category = 'selected_area_only'
        elif 'local' in levels:
            category = 'advanced_local_only'
        elif 'national' in levels:
            category = 'national_directory_no_local'
        elif 'regional' in levels:
            category = 'regional_directory_no_local'
        elif levels:
            category = 'other_directory_no_local'
        else:
            category = 'no_directory'
        choices = sorted({(region, label) for region, label in local if region})
        entries.append({'code': code, 'jurisdiction': name, 'category': category,
                        'quick_routes': len(local), 'broader_routes': broad, 'area_routes': scoped,
                        'listed_areas': [{'code': region, 'label': label} for region, label in choices],
                        'advanced_levels': sorted(levels)})
    counts = Counter(row['category'] for row in entries)
    quick_jurisdictions = sum(bool(row['quick_routes']) for row in entries)
    advanced_only = sum(not row['quick_routes'] and bool(row['advanced_levels']) for row in entries)
    return {'named_jurisdictions': len(entries), 'quick_local_jurisdictions': quick_jurisdictions,
            'advanced_only_jurisdictions': advanced_only, 'jurisdictions_with_directory_options': quick_jurisdictions + advanced_only,
            'quick_routes': sum(row['quick_routes'] for row in entries),
            'categories': dict(sorted(counts.items())), 'entries': entries}


def coverage(rows):
    counts = Counter(row[0] for row in rows)
    return {**{COUNT_KEYS[k]: counts[k] for k in KINDS}, 'unique_sources': len({row[1] for row in rows})}


PRIVATE_GUIDE = 'OneTomorrow_Representative_Source_Audit_Guide.md'
MAX_DISCOVERY_BODY = 256 * 1024
PENDING = 'queued_index_only_not_verified'
WITHHELD = 'resolved_withheld_direct_attempt'
PUBLISHED = 'resolved_published_direct_attempt'


def source_id(url):
    return 'src-' + hashlib.sha256(url.encode()).hexdigest()[:12]


def evidence_matches(url, evidence, root, guide=None):
    require(bool(evidence), 'Missing source evidence')
    for item in evidence:
        if item['document'] == PRIVATE_GUIDE:
            require(guide is not None and guide.is_file(), 'Private source guide required for queued evidence')
            doc = guide
        else:
            doc = (root / item['document']).resolve()
            require(doc.is_relative_to(root.resolve()) and doc.is_file(), 'Invalid evidence document')
        lines = doc.read_text().splitlines()
        indexes = item['lines']
        require(indexes and all(type(i) is int and 1 <= i <= len(lines) for i in indexes), 'Invalid source evidence line')
        require(any(url in lines[i-1] for i in indexes), f'Exact URL absent from evidence: {source_id(url)}')


def aware_time(value):
    timestamp = datetime.fromisoformat(value)
    require(timestamp.utcoffset() is not None, 'Source timestamp lacks timezone')
    return timestamp


def check_discovery(active, candidates, queue, root, guide):
    active_by_url = {x['url']: x for x in active}
    withheld_by_url = {x['url']: x for x in candidates}
    require(len(withheld_by_url) == len(candidates), 'Duplicate discovery candidate URL')
    require(not active_by_url.keys() & withheld_by_url.keys(), 'Candidate also published as active')
    for record in candidates:
        url = record['url']
        secure_url(url)
        require(record['id'] == source_id(url), 'Discovery candidate identity mismatch')
        for field in ('publisher_authority', 'classification', 'provenance_method', 'finding'):
            require(bool(record[field]), f'Missing candidate {field}')
        require(date.fromisoformat(record['next_due']) >= date.fromisoformat(record['historical_date']), 'Invalid candidate review schedule')
        evidence_matches(url, record['evidence'], root, guide)
    require(len({q['url'] for q in queue}) == len(queue), 'Duplicate queued URL')
    require([q['rank'] for q in queue] == list(range(1, len(queue)+1)), 'Invalid or duplicate queue rank')
    pending = 0
    for q in queue:
        url = q['url']
        secure_url(url)
        require(q['id'] == source_id(url), 'Queued source identity mismatch')
        require(q['status'] in (PENDING, WITHHELD, PUBLISHED), 'Unknown queue status')
        for field in ('publisher_authority', 'method', 'indexed_evidence_and_required_check', 'scope_and_limit', 'source_commit'):
            require(bool(q[field]), f'Missing queued {field}')
        discovered = aware_time(q['discovery_date_utc'])
        require(aware_time(q['next_eligible']) >= discovered, 'Queue eligible before discovery')
        cap = q['initial_max_body_bytes']
        require(type(cap) is int and 0 < cap <= MAX_DISCOVERY_BODY, 'Invalid queued body cap')
        evidence_matches(url, q['evidence'], root, guide)
        if q['status'] == PENDING:
            require(url not in active_by_url and url not in withheld_by_url, 'Unattempted queue overlaps active or attempted inventory')
            require('resolution' not in q, 'Pending queue entry contains resolution')
            pending += 1
            continue
        resolution = q.get('resolution')
        require(isinstance(resolution, dict), 'Resolved queue entry lacks resolution')
        observed = aware_time(resolution['date_utc'])
        require(observed >= discovered, 'Resolution predates discovery')
        body = resolution['body_bytes_read']
        direct_cap = resolution.get('max_body_bytes', cap)
        require(type(direct_cap) is int and 0 < direct_cap <= MAX_DISCOVERY_BODY, 'Invalid resolution body cap')
        require(type(body) is int and 0 <= body <= direct_cap, 'Resolution exceeds body cap')
        require(type(resolution['cap_reached']) is bool and resolution['cap_reached'] == (body == direct_cap), 'Inconsistent body-cap flag')
        require(bool(resolution['finding']) and bool(resolution['source_commit']), 'Missing resolution evidence context')
        evidence_matches(url, resolution['evidence'], root, guide)
        if q['status'] == WITHHELD:
            require(url in withheld_by_url and url not in active_by_url, 'Withheld queue resolution missing nonactive candidate')
            record = withheld_by_url[url]
            require(record.get('http_status') == resolution['http_status'] and record.get('body_bytes_read') == body and record.get('date_utc') == resolution['date_utc'], 'Withheld queue resolution differs from recorded attempt')
        else:
            require(url in active_by_url and url not in withheld_by_url, 'Published queue resolution missing active source')
            require(type(resolution['http_status']) is int and 200 <= resolution['http_status'] < 300 and body > 0, 'Published queue resolution lacks successful body evidence')
            require(any(o.get('result') == 'confirmed_source_and_scope' and o.get('date_utc') == resolution['date_utc'] and o.get('http_status') == resolution['http_status'] and o.get('body_bytes_read') == body for o in active_by_url[url].get('imported_discovery_observations', [])), 'Published queue resolution lacks matching scope confirmation')
    return len(withheld_by_url), pending



AUDIT_BODY_CAP = 256 * 1024
AUDIT_DAY_CAP = 2 * 1024 * 1024
AUDIT_RESULTS = ('confirmed_source_and_scope', 'reachable_only', 'blocked_or_unavailable')


def check_daily_audits(active, daily_runs):
    """Reconcile only direct audit attempts; discovery imports and planned slots are not attempts."""
    eastern = ZoneInfo('America/New_York')
    by_day = {}
    for source in active:
        for event in source.get('audit_history', []):
            day = date.fromisoformat(event['audit_date_et'])
            quarter = f'{day.year}-Q{(day.month-1)//3+1}'
            require(event['quarter'] == quarter, 'Audit quarter does not match date')
            require(aware_time(event['checked_at_utc']).astimezone(eastern).date() == day,
                    'Audit timestamp does not match Eastern date')
            bucket = by_day.setdefault(day, {})
            require(source['id'] not in bucket, 'Duplicate daily source audit event')
            require(event['result'] in AUDIT_RESULTS and bool(event['finding']), 'Invalid direct audit result')
            attempts = [event]
            if 'repeat' in event:
                repeat = event['repeat']
                require(aware_time(repeat['checked_at_utc']) >= aware_time(event['checked_at_utc']) and
                        aware_time(repeat['checked_at_utc']).astimezone(eastern).date() == day,
                        'Invalid repeat audit time')
                require(repeat['result'] in AUDIT_RESULTS and bool(repeat['finding']), 'Invalid repeat audit result')
                attempts.append(repeat)
            for attempt in attempts:
                body, status = attempt['body_bytes_read'], attempt['http_status']
                require(type(body) is int and 0 <= body <= AUDIT_BODY_CAP, 'Audit response exceeds body cap')
                if attempt['result'] == 'confirmed_source_and_scope':
                    require(type(status) is int and 200 <= status < 300 and body > 0,
                            'Confirmed audit lacks successful body evidence')
            bucket[source['id']] = (event['result'], len(attempts),
                                    sum(a['body_bytes_read'] for a in attempts))
    seen = set()
    total_requests = total_bytes = 0
    for run in daily_runs:
        day = date.fromisoformat(run['audit_date_et'])
        require(day not in seen, 'Duplicate daily audit summary')
        seen.add(day)
        require(run['quarter'] == f'{day.year}-Q{(day.month-1)//3+1}', 'Audit summary quarter mismatch')
        bucket = by_day.get(day, {})
        ids = run['source_ids']
        require(0 < len(ids) <= 4 and len(set(ids)) == len(ids) and set(ids) == set(bucket),
                'Audit summary missing, duplicate or excess sources')
        requests = sum(v[1] for v in bucket.values())
        body = sum(v[2] for v in bucket.values())
        require(requests == run['requests'] and requests <= 8, 'Audit request count mismatch or cap exceeded')
        require(body == run['body_bytes_read'] and body <= AUDIT_DAY_CAP, 'Audit byte count mismatch or cap exceeded')
        counts = Counter(v[0] for v in bucket.values())
        for result, field in [('confirmed_source_and_scope', 'confirmed_scope'),
                              ('reachable_only', 'reachable_only_or_inconclusive'),
                              ('blocked_or_unavailable', 'blocked_or_unavailable')]:
            require(counts[result] == run.get(field, 0), 'Audit result count mismatch')
        total_requests += requests
        total_bytes += body
    require(seen == set(by_day), 'Direct audit event missing daily summary')
    return {'daily_audit_runs': len(seen), 'daily_audit_requests': total_requests,
            'daily_audit_body_bytes': total_bytes}


def check_quarterly_snapshot(active, quarterly, daily_runs):
    """Cross-check the latest complete forecast against direct evidence, not discovery."""
    if not quarterly:
        return {}
    # Earlier, partial pilot quarters retain their original historical counts.
    quarter = max(quarterly)
    snapshot = quarterly[quarter]
    if 'as_of_et' not in snapshot:
        return {}
    as_of = date.fromisoformat(snapshot['as_of_et'])
    quarter_number = (as_of.month - 1) // 3 + 1
    require(quarter == f'{as_of.year}-Q{quarter_number}', 'Quarterly snapshot date mismatch')
    require(all(date.fromisoformat(run['audit_date_et']) <= as_of for run in daily_runs),
            'Quarterly snapshot predates direct audit receipt')
    start = date(as_of.year, (quarter_number - 1) * 3 + 1, 1)
    end_exclusive = (date(as_of.year + 1, 1, 1) if quarter_number == 4
                     else date(as_of.year, quarter_number * 3 + 1, 1))
    days = (end_exclusive - start).days
    attempted = set()
    confirmed = set()
    for source in active:
        for event in source.get('audit_history', []):
            if event['quarter'] == quarter:
                attempted.add(source['id'])
                if event['result'] == 'confirmed_source_and_scope':
                    confirmed.add(source['id'])
    # Every elapsed calendar day consumes its planned slots even when a
    # check was missed; extra checks never magically create future slots.
    normal_remaining = 2 * (end_exclusive - as_of).days - 2
    pending = len(active) - len(attempted)
    expected = {
        'calendar_days': days,
        'normal_daily_sources': 2,
        'normal_attempt_capacity': 2 * days,
        'active_unique_sources_current': len(active),
        'attempted': len(attempted),
        'confirmed': len(confirmed),
        'unresolved': len(attempted - confirmed),
        'not_attempted_in_direct_audit': pending,
        'normal_slots_remaining': normal_remaining,
        'remaining_first_pass_slots': pending,
        'reserved_slots_after_first_pass': normal_remaining - pending,
    }
    for field, value in expected.items():
        require(type(snapshot.get(field)) is int and snapshot[field] == value,
                f'Quarterly snapshot counter mismatch: {field}')
    return {'quarterly_active_sources': len(active), 'quarterly_direct_attempted': len(attempted),
            'quarterly_direct_confirmed': len(confirmed), 'quarterly_pending': pending,
            'quarterly_normal_reserve_slots': normal_remaining - pending}


def check_register(rows, register, root, guide=None):
    require(register['schema_version'] == 1, 'Unsupported source register format')
    active = register['sources']
    urls = {source['url'] for source in active}
    require(len(active) == len(urls), 'Duplicate active URL')
    declared = []
    for source in active:
        url = source['url']
        require(secure_url(url) == source['authority_host'], 'Source authority host mismatch')
        require(source['id'] == source_id(url), 'Source identity mismatch')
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
    withheld, pending = check_discovery(active, register['discovery_candidates'], register['queued_discovery'], root, guide)
    return {'active_sources': len(urls), 'nonactive_candidates': withheld, 'pending_index_only': pending,
            **check_daily_audits(active, register.get('daily_runs', [])),
            **check_quarterly_snapshot(active, register.get('quarterly_coverage', {}),
                                       register.get('daily_runs', []))}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--register', type=Path, help='Optional local private JSON; never committed or published')
    cli.add_argument('--jurisdictions', action='store_true', help='Include country/area availability and map-ready categories, no population or individual contact claims')
    args = cli.parse_args()
    html = (ROOT / 'find-representatives.html').read_text()
    rows = site_sources(html,
                        json.loads((ROOT / 'assets/official-contact-history-v1.json').read_text()))
    report = coverage(rows)
    geographic = jurisdiction_summary(html)
    require(geographic['quick_routes'] == report['quick_routes'], 'Jurisdiction counts disagree with published quick routes')
    if args.jurisdictions:
        report['jurisdictions'] = geographic
    require(all(report[key] > 0 for key in COUNT_KEYS.values()), 'A published source category is empty')
    if args.register:
        report.update(check_register(rows, json.loads(args.register.read_text()), ROOT, args.register.with_name(PRIVATE_GUIDE)))
    report['network_requests'] = 0
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
