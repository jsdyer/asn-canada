from io import BytesIO
from ipaddress import ip_network
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from refresh import coverage, evidence, ROOT, visibility


class Coverage(unittest.TestCase):
    def test_nested_shared_and_adjacent(self):
        nets = list(map(ip_network, ['192.0.2.0/24','192.0.2.128/25','192.0.2.0/24','192.0.3.0/24']))
        self.assertEqual(coverage(nets), 512)
        self.assertEqual(coverage([ip_network('2001:db8::/32')]), 2**96)

    def test_exact_source_and_threshold(self):
        rows = b"""# updated 2026-01-01 01:00:00 UTC
192.000.002.255 80 6 25 10 00:00 01:00
192.0.2.255 443 6 21 11 00:00 01:00
192.0.2.1 80 6 999 9 00:00 01:00
192.0.3.0 80 6 999 99 00:00 01:00
"""
        nets = [ip_network('192.0.2.0/24')]
        with self.assertRaises(ValueError):
            evidence(BytesIO(rows), nets)
        feed = evidence(BytesIO(rows+b'# http://creativecommons.org/licenses/by-nc-sa/2.5/\n'), nets)
        self.assertEqual(feed['rows'], [['192.0.2.255',11,21,443,6]])

    def test_two_lists_can_disagree_in_both_directions(self):
        rows = [[1,'A',False,{24:1},{40:1},256,'1'], [2,'B',True,{},{},0,'0'],
                [3,'C',True,{24:1},{},256,'0']]
        comparison = visibility(rows)
        self.assertEqual(comparison['ris_only'], [1])
        self.assertEqual(comparison['registry_only'], [2])
        self.assertEqual(comparison['either'],2)
        self.assertEqual(comparison['both_sources'],1)
        self.assertEqual(comparison, visibility(json.loads(json.dumps(rows))))

    def test_published_totals(self):
        read = lambda key: json.loads((ROOT/(key+'.json')).read_text())
        routes, status = read('routes'), read('status')
        self.assertEqual(status['visibility'], visibility(read('networks')))
        all_nets = {4:[],6:[]}
        for asn, _, _, four, six, count4, count6 in read('networks'):
            nets = {4:[],6:[]}
            for prefix, peers in routes.get(str(asn),[]):
                net = ip_network(prefix)
                self.assertGreaterEqual(peers,10)
                nets[net.version].append(net)
                all_nets[net.version].append(net)
            for version, hist, count in [(4,four,count4),(6,six,count6)]:
                self.assertEqual(len(nets[version]),sum(hist.values()))
                self.assertEqual(coverage(nets[version]),int(count))
        for version, nets in all_nets.items():
            self.assertEqual(coverage(nets),int(status['addresses'+str(version)]))
