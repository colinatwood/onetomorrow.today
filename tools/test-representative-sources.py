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
            with self.assertRaises(ValueError):
                check.check_register(self.rows, changed, self.root)


if __name__ == '__main__':
    unittest.main()
