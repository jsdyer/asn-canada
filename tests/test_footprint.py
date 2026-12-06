from io import StringIO
import json
from pathlib import Path
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from footprint import aggregate, compact, edition


class Footprint(unittest.TestCase):
    def test_crossing_nested_and_shared_ranges_and_unmatched_gaps(self):
        routes={1:[('192.0.2.0/24',10),('192.0.2.0/25',10)],2:[('192.0.2.128/25',20)]}
        geo=StringIO('192.0.1.0,192.0.2.159,NA,CA,Alberta,Sample,0,0\n'
                     '192.0.2.160,192.0.2.191,NA,US,Texas,Other,0,0\n')
        registry=iter(['2|nro|20261201|1','nro|*|ipv4|*|1|summary',
                       'arin|CA|ipv4|192.0.2.0|200|19940611|assigned'])
        result=aggregate(routes,geo,registry,{})
        self.assertEqual(result['1']['regions'],{'Alberta':160,'Outside Canada':32,'Unlabelled':64})
        self.assertEqual(result['2']['countries'],{'CA':32,'US':32,'Unlabelled':64})
        self.assertEqual(result['2']['decades'],{'1990s':72,'Unlabelled':56})
        self.assertEqual(result['1']['cities'],{'Other city labels':192,'Unlabelled':64})

    def test_city_limit_and_missing_rows(self):
        counts={str(i):256 for i in range(11)}
        self.assertEqual(compact(counts,3000,True)['Other city labels'],256)
        with self.assertRaises(ValueError): compact(counts,1)
        with self.assertRaises(ValueError): edition('a broken download page')

    def test_all_saved_views_reconcile(self):
        root=ROOT/'web/data'
        meta=json.loads((root/'footprint.json').read_text())
        rows={}
        for i in range(meta['shards']):
            shard=json.loads((root/f'footprint-{i}.json').read_text())
            for key,row in shard.items():
                self.assertEqual(int(key)%meta['shards'],i)
                for group in ['regions','cities','countries','decades']:
                    self.assertEqual(sum(row[group].values()),row['total'])
                rows[key]=row['total']
        if not meta['retained']:
            self.assertEqual(rows,{str(r[0]):r[5] for r in json.loads((root/'networks.json').read_text()) if r[5]})
            self.assertEqual(meta['routes'],json.loads((root/'status.json').read_text())['v4'])
