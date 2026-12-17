"""Exercise independent date clocks, bucketing and bad archive metadata."""
import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import announcement_history as history


class NationalHistoryTests(unittest.TestCase):
    def setUp(self):
        self.status = dict(registry='2026-11-29', retrieved='2026-12-01', v4='2026-12-01',
                           v6='2026-12-01', count=3, routed=2, min_peers=10)
        # Both the five-column archive and seven-column current layout.
        self.rows = [[1,'Example',True,{'24':3},{'48':2}],
                     [2,'Example',True,{},{},0,'0'], [3,'Example',False,{},{}]]
        self.obs = history.count(self.status,self.rows)
        self.base = history.append(dict(schema=1,min_peers=10,rows=[]),self.obs)

    def test_dual_stack_counts_once_and_registry_visibility_is_separate(self):
        self.assertEqual(self.obs['announced'],1)
        self.assertEqual(self.obs['registered'],3)
        self.assertEqual(self.obs['date'],'2026-12-01')
        self.assertEqual(self.obs['registry'],'2026-11-29')
        split=history.count(dict(self.status,v6='2026-11-30'),self.rows)
        self.assertIsNone(split)
        self.assertEqual(history.append(self.base,split),self.base)

    def test_replace_same_day_skip_gaps_and_reject_regressions(self):
        new=dict(self.obs,announced=2,registry='2026-11-30')
        fixed=history.append(self.base,new)
        self.assertEqual(fixed['rows'],[new])
        another=dict(new,date='2026-12-15',retrieved='2026-12-16')
        self.assertEqual(history.append(fixed,another)['rows'],[new,another])
        with self.assertRaises(ValueError):
            history.append(fixed,self.obs)
        with self.assertRaises(ValueError):
            history.append(fixed,dict(new,date='2026-11-30'))

    def test_reject_duplicates_threshold_shift_malformed_dates_and_counts(self):
        for updates in (dict(count=2),dict(routed=1),dict(min_peers=5),
                        dict(registry='2026-12-09'),dict(v4='2026-11-31')):
            with self.assertRaises(ValueError):
                history.count(dict(self.status,**updates),self.rows)
        for index,value in [(0,2),(2,1),(3,{'7':-2}),(4,{'129':1})]:
            rows=copy.deepcopy(self.rows)
            rows[0][index]=value
            with self.assertRaises(ValueError):
                history.count(self.status,rows)
        for update in [dict(count=2),dict(latest='2026-12-20'),dict(retrieved='2026-12-07')]:
            with self.assertRaises(ValueError):
                history.validate(dict(self.base,**update))

    def test_retained_history_reconciles_to_latest_directory(self):
        history.verify(history.DATA)
        data=json.loads((history.DATA/'history.json').read_text())
        self.assertEqual(data['count'],len(data['rows']))
        self.assertEqual(data['latest'],data['rows'][-1]['date'])
