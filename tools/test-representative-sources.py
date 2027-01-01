"""Synthetic, offline negative cases for source reconciliation."""
import copy
import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('source_check', Path(__file__).with_name('check-representative-sources.py'))
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)

URL = 'https://example.gov/municipal?language=en&level=local'
ROW = '<li data-directory data-countries="xx" data-levels="local"><a href="https://example.gov/municipal?language=en&amp;level=local" referrerpolicy="no-referrer">Municipal directory</a><a href="https://example.org/report">Report</a></li>'
QUICK = '<li data-quick-country="xx" data-quick-region="region" data-region-label="Region"><a href="https://example.gov/municipal?language=en&amp;level=local" referrerpolicy="no-referrer">Local directory</a></li>'


class SourceChecks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / 'evidence.md').write_text(URL + '\n')
        self.rows = check.site_sources(ROW + QUICK, {'records': []})
        self.register = {'schema_version': 1, 'coverage': check.coverage(self.rows),
                         'sources': [{'url': URL,'id':'src-'+hashlib.sha256(URL.encode()).hexdigest()[:12],
                                      'authority_host':'example.gov','source_commit':'synthetic','provenance_method':'fixture',
                                      'historical_status':'not a real source check','next_due':'2027-03-31','first_registered':'2026-12-31',
                                      'evidence':[{'document':'evidence.md','lines':[1]}],
                                      'uses':[{'kind':k,'label':label,'countries':list(countries),'levels':list(levels)}
                                              for k,_,label,countries,levels in self.rows]}],
                         'discovery_candidates': [], 'queued_discovery': []}

    def test_exact_escaped_href_and_two_uses(self):
        self.assertEqual(len(self.rows), 2)
        self.assertEqual(check.check_register(self.rows, self.register, self.root)['active_sources'], 1)

    def test_gate_missing_mirror_or_wrong_country(self):
        for markup in [QUICK, ROW.replace('data-countries="xx"', 'data-countries="yy"') + QUICK]:
            with self.assertRaisesRegex(ValueError, 'advanced local source'):
                check.site_sources(markup, {'records': []})

    def test_region_labels_are_unambiguous_and_reserved_fallback_stays_distinct(self):
        second = QUICK.replace('Local directory', 'Second directory')
        self.assertEqual(len(check.site_sources(ROW + QUICK + second, {'records': []})), 3)
        for invalid in [second.replace('data-region-label="Region"', 'data-region-label="Different"'),
                        second.replace('data-quick-region="region"', 'data-quick-region="another"'),
                        second.replace('data-quick-region="region"', 'data-quick-region="other"')]:
            with self.assertRaises(ValueError):
                check.site_sources(ROW + QUICK + invalid, {'records': []})

    def test_map_categories_distinguish_mixed_and_advanced_only_without_counting_aggregates(self):
        picker = '<select id="finderCountry"><option value="">Choose</option><option value="xx">Xland</option><option value="yy">Yland</option><option value="zz">Zland</option><option value="aa">Aland</option><option value="bb">Bland</option><option value="eu">European Union</option><option value="other">Other</option></select>'
        broad = QUICK.replace(' data-quick-region="region" data-region-label="Region"', '').replace('Local directory', 'Broader local')
        local_y = QUICK.replace('data-quick-country="xx"', 'data-quick-country="yy"')
        national = ROW.replace('data-countries="xx"', 'data-countries="zz"').replace('data-levels="local"', 'data-levels="national"')
        regional = ROW.replace('data-countries="xx"', 'data-countries="aa eu"').replace('data-levels="local"', 'data-levels="regional"')
        summary = check.jurisdiction_summary(picker + ROW + QUICK + broad + local_y + national + regional)
        self.assertEqual(summary['named_jurisdictions'], 5)
        self.assertEqual(summary['quick_local_jurisdictions'], 2)
        self.assertEqual(summary['advanced_only_jurisdictions'], 2)
        self.assertEqual(summary['jurisdictions_with_directory_options'], 4)
        self.assertEqual(summary['quick_routes'], 3)
        self.assertEqual(summary['categories'], {'mixed_local': 1, 'selected_area_only': 1, 'national_directory_no_local': 1, 'regional_directory_no_local': 1, 'no_directory': 1})
        x = next(e for e in summary['entries'] if e['code'] == 'xx')
        self.assertEqual(x['listed_areas'], [{'code': 'region', 'label': 'Region'}])
        self.assertEqual(x['broader_routes'], 1)
        self.assertEqual(x['area_routes'], 1)

    def test_map_categories_reject_unreachable_source_and_duplicate_country(self):
        picker = '<select id="finderCountry"><option value="xx">Xland</option><option value="other">Other</option></select>'
        for markup in [picker + QUICK.replace('data-quick-country="xx"', 'data-quick-country="yy"'),
                       picker + ROW.replace('data-countries="xx"', 'data-countries="yy"'),
                       picker.replace('</select>', '<option value="xx">Duplicate</option></select>')]:
            with self.assertRaises(ValueError):
                check.jurisdiction_summary(markup)

    def test_no_referrer_and_https_required(self):
        for markup in [ROW.replace('referrerpolicy="no-referrer"', ''), ROW.replace('https://example.gov','http://example.gov')]:
            with self.assertRaises(ValueError):
                check.site_sources(markup + QUICK, {'records': []})

    def test_wrong_scope_missing_use_or_counter_drift(self):
        for mutate in [lambda r: r['sources'][0]['uses'][0].update(countries=['yy']),
                       lambda r: r['sources'][0]['uses'].pop(),
                       lambda r: r['coverage'].update(unique_sources=2)]:
            changed = copy.deepcopy(self.register)
            mutate(changed)
            with self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root)

    def test_evidence_mismatch_or_bad_line(self):
        for lines in [[2], [0]]:
            changed = copy.deepcopy(self.register)
            changed['sources'][0]['evidence'][0]['lines'] = lines
            with self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root)
        (self.root / 'evidence.md').write_text('Different source\n')
        with self.assertRaisesRegex(ValueError, 'Exact URL absent'):
            check.check_register(self.rows, self.register, self.root)

    def test_unattempted_and_withheld_do_not_count_as_active(self):
        for category, extra in [('discovery_candidates', {}), ('queued_discovery', {'status':'queued_index_only_not_verified'})]:
            changed = copy.deepcopy(self.register)
            changed[category] = [{'url': URL, **extra}]
            if category == 'queued_discovery':
                changed[category] = [self.queue_record(URL)]
            with self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root, self.root / check.PRIVATE_GUIDE)


    def test_daily_audit_receipts_and_caps(self):
        source = self.register['sources'][0]
        event = {'audit_date_et': '2027-01-01', 'quarter': '2027-Q1',
                 'checked_at_utc': '2027-01-01T13:00:00Z', 'http_status': 200,
                 'body_bytes_read': 100, 'result': 'confirmed_source_and_scope',
                 'finding': 'Synthetic source scope observation'}
        source['audit_history'] = [event]
        self.register['daily_runs'] = [{'audit_date_et': '2027-01-01', 'quarter': '2027-Q1',
                                        'source_ids': [source['id']], 'requests': 1,
                                        'body_bytes_read': 100, 'confirmed_scope': 1}]
        self.assertEqual(check.check_register(self.rows, self.register, self.root)['daily_audit_body_bytes'], 100)
        for update in ({'requests': 2}, {'body_bytes_read': 101}, {'confirmed_scope': 0},
                       {'source_ids': [source['id'], source['id']]}, {'quarter': '2026-Q4'}):
            changed = copy.deepcopy(self.register)
            changed['daily_runs'][0].update(update)
            with self.subTest(update=update), self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root)
        for update in ({'http_status': 403}, {'body_bytes_read': 262145},
                       {'checked_at_utc': '2027-01-01T02:00:00Z'}, {'result': 'invented'}):
            changed = copy.deepcopy(self.register)
            changed['sources'][0]['audit_history'][0].update(update)
            with self.subTest(update=update), self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root)
        changed = copy.deepcopy(self.register)
        changed['daily_runs'] = []
        with self.assertRaisesRegex(ValueError, 'missing daily summary'):
            check.check_register(self.rows, changed, self.root)
        event['repeat'] = {'checked_at_utc': '2027-01-01T13:01:00Z', 'http_status': 302,
                           'body_bytes_read': 0, 'result': 'blocked_or_unavailable', 'finding': 'No redirect followed'}
        self.register['daily_runs'][0]['requests'] = 2
        self.assertEqual(check.check_register(self.rows, self.register, self.root)['daily_audit_requests'], 2)

    def test_quarterly_forecast_counts_distinct_direct_sources_and_calendar_slots(self):
        source = self.register['sources'][0]
        event = {'audit_date_et': '2027-01-01', 'quarter': '2027-Q1',
                 'checked_at_utc': '2027-01-01T13:00:00Z', 'http_status': 200,
                 'body_bytes_read': 100, 'result': 'confirmed_source_and_scope',
                 'finding': 'Synthetic source scope observation'}
        source['audit_history'] = [event, {**event, 'audit_date_et': '2027-01-03',
                                          'checked_at_utc': '2027-01-03T13:00:00Z'}]
        source['imported_discovery_observations'] = [{'result': 'confirmed_source_and_scope'}]
        self.register['daily_runs'] = [{'audit_date_et': x['audit_date_et'], 'quarter': x['quarter'],
                                        'source_ids': [source['id']], 'requests': 1,
                                        'body_bytes_read': 100, 'confirmed_scope': 1}
                                       for x in source['audit_history']]
        snapshot = {'as_of_et': '2027-01-03', 'calendar_days': 90, 'normal_daily_sources': 2,
                    'normal_attempt_capacity': 180, 'active_unique_sources_current': 1,
                    'attempted': 1, 'confirmed': 1, 'unresolved': 0,
                    'not_attempted_in_direct_audit': 0, 'normal_slots_remaining': 174,
                    'remaining_first_pass_slots': 0, 'reserved_slots_after_first_pass': 174}
        self.register['quarterly_coverage'] = {'2026-Q4': {'partial_baseline_only': True},
                                               '2027-Q1': snapshot}
        result = check.check_register(self.rows, self.register, self.root)
        self.assertEqual(result['quarterly_direct_attempted'], 1)
        self.assertEqual(result['quarterly_normal_reserve_slots'], 174)
        for field in ['active_unique_sources_current', 'attempted', 'confirmed', 'unresolved',
                      'not_attempted_in_direct_audit', 'normal_slots_remaining',
                      'remaining_first_pass_slots', 'reserved_slots_after_first_pass']:
            changed = copy.deepcopy(self.register)
            changed['quarterly_coverage']['2027-Q1'][field] += 1
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'Quarterly snapshot counter mismatch'):
                check.check_register(self.rows, changed, self.root)
        changed = copy.deepcopy(self.register)
        changed['quarterly_coverage']['2027-Q1']['as_of_et'] = '2027-01-02'
        with self.assertRaisesRegex(ValueError, 'predates direct audit receipt'):
            check.check_register(self.rows, changed, self.root)

    def queue_record(self, url):
        (self.root / check.PRIVATE_GUIDE).write_text(url + '\n')
        return {'id': check.source_id(url), 'url': url, 'rank': 1, 'publisher_authority': 'Synthetic authority',
                'discovery_date_utc': '2026-12-31T20:00:00+00:00', 'next_eligible': '2027-01-01T02:00:00-05:00',
                'method': 'Index only', 'status': check.PENDING, 'indexed_evidence_and_required_check': 'Confirm scope',
                'scope_and_limit': 'Synthetic local office', 'initial_max_body_bytes': 131072, 'source_commit': 'synthetic',
                'evidence': [{'document': check.PRIVATE_GUIDE, 'lines': [1]}]}

    def resolve(self, q, status):
        q['status'] = status
        q['resolution'] = {'date_utc': '2027-01-01T07:00:01+00:00', 'http_status': 200, 'body_bytes_read': 123,
                           'cap_reached': False, 'finding': 'Synthetic scope evidence', 'source_commit': 'synthetic',
                           'evidence': copy.deepcopy(q['evidence']), 'next_due': '2027-01-07'}
        return q['resolution']

    def test_pending_queue_evidence_identity_rank_and_status(self):
        q = self.queue_record('https://example.gov/other')
        self.register['queued_discovery'] = [q]
        guide = self.root / check.PRIVATE_GUIDE
        self.assertEqual(check.check_register(self.rows, self.register, self.root, guide)['pending_index_only'], 1)
        for change in ({'status': 'invented'}, {'id': 'src-wrong'}, {'rank': 2}, {'initial_max_body_bytes': 262145},
                       {'resolution': {}}, {'next_eligible': '2026-12-01T00:00:00+00:00'},
                       {'evidence': [{'document': check.PRIVATE_GUIDE, 'lines': [2]}]}):
            changed = copy.deepcopy(self.register)
            changed['queued_discovery'][0].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root, guide)
        with self.assertRaisesRegex(ValueError, 'guide required'):
            check.check_register(self.rows, self.register, self.root)
        guide.write_text('Different URL\n')
        with self.assertRaisesRegex(ValueError, 'Exact URL absent'):
            check.check_register(self.rows, self.register, self.root, guide)

    def test_withheld_resolution_must_match_candidate_and_budget(self):
        url = 'https://example.gov/other'
        q = self.queue_record(url)
        resolution = self.resolve(q, check.WITHHELD)
        self.register['queued_discovery'] = [q]
        guide = self.root / check.PRIVATE_GUIDE
        with self.assertRaisesRegex(ValueError, 'missing nonactive candidate'):
            check.check_register(self.rows, self.register, self.root, guide)
        self.register['discovery_candidates'] = [{'url': url, 'id': check.source_id(url), 'publisher_authority': 'Synthetic',
                                                  'classification': 'withheld_alternative', 'provenance_method': 'fixture',
                                                  'historical_date': '2027-01-01', 'next_due': '2027-01-07',
                                                  'http_status': 200, 'body_bytes_read': 123, 'date_utc': resolution['date_utc'],
                                                  'finding': 'Insufficient', 'evidence': copy.deepcopy(q['evidence'])}]
        result = check.check_register(self.rows, self.register, self.root, guide)
        self.assertEqual(result['pending_index_only'], 0)
        self.assertEqual(result['nonactive_candidates'], 1)
        for change in ({'body_bytes_read': 131073}, {'body_bytes_read': 124}, {'cap_reached': True},
                       {'http_status': 206}, {'date_utc': '2026-12-01T00:00:00+00:00'}):
            changed = copy.deepcopy(self.register)
            changed['queued_discovery'][0]['resolution'].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root, guide)

    def test_published_resolution_requires_direct_scope_confirmation(self):
        q = self.queue_record(URL)
        self.register['queued_discovery'] = [q]
        resolution = self.resolve(q, check.PUBLISHED)
        guide = self.root / check.PRIVATE_GUIDE
        with self.assertRaisesRegex(ValueError, 'matching scope confirmation'):
            check.check_register(self.rows, self.register, self.root, guide)
        self.register['sources'][0]['imported_discovery_observations'] = [{'date_utc': resolution['date_utc'],
            'http_status': 200, 'body_bytes_read': 123, 'result': 'confirmed_source_and_scope'}]
        self.assertEqual(check.check_register(self.rows, self.register, self.root, guide)['pending_index_only'], 0)
        bad = copy.deepcopy(self.register)
        bad['queued_discovery'][0]['resolution']['http_status'] = 503
        bad['sources'][0]['imported_discovery_observations'][0]['http_status'] = 503
        with self.assertRaisesRegex(ValueError, 'successful body evidence'):
            check.check_register(self.rows, bad, self.root, guide)
        self.register['sources'][0]['imported_discovery_observations'][0]['result'] = 'reachable_only'
        with self.assertRaisesRegex(ValueError, 'matching scope confirmation'):
            check.check_register(self.rows, self.register, self.root, guide)


if __name__ == '__main__':
    unittest.main()
