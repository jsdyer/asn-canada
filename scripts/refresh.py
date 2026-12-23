"""Build the Canadian ASN directory from RIPEstat, the RIPE ASN name list and RIS."""
from concurrent.futures import ThreadPoolExecutor
import footprint
import announcement_history
from datetime import datetime, timezone
from collections import Counter
from bisect import bisect_right
from ipaddress import IPv4Address, collapse_addresses, ip_network
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1] / 'web/data'
COUNTRY = 'https://stat.ripe.net/data/country-asns/data.json?resource=ca&lod=1'
NAMES = 'https://ftp.ripe.net/ripe/asnames/asn.txt'
RIS = 'https://www.ris.ripe.net/dumps/riswhoisdump.IPv{}.gz'

FEED = 'https://feeds.dshield.org/feeds/daily_sources'

def coverage(routes):
    return sum(net.num_addresses for net in collapse_addresses(routes))

def evidence(stream, networks):
    # Binary search the disjoint union so nested and shared prefixes count once.
    spans = sorted((int(n.network_address), int(n.broadcast_address))
                   for n in collapse_addresses(networks))
    starts = [a for a, _ in spans]
    stamp, complete, checked = None, False, 0
    best = {}
    for line in stream:
        if line.startswith(b'# updated '):
            stamp = datetime.strptime(line.decode().strip(), '# updated %Y-%m-%d %H:%M:%S UTC').isoformat()+'Z'
        if b'creativecommons.org/licenses/by-nc-sa/2.5/' in line:
            complete = True
        if line.startswith(b'#') or not line.strip():
            continue
        addr, port, protocol, reports, targets, first, last = line.split()
        checked += 1
        if int(targets) < 10 or b':' in addr:
            continue
        ip = IPv4Address(bytes(int(o) for o in addr.split(b'.')))
        i = bisect_right(starts, int(ip))-1
        if i < 0 or int(ip) > spans[i][1]:
            continue
        row = [int(targets), int(reports), int(port), int(protocol)]
        if row > best.get(str(ip), []):
            best[str(ip)] = row
    if not stamp or not complete or not checked:
        raise ValueError('Missing DShield timestamp, rows or licence footer')
    return dict(updated=stamp, source=FEED, attribution='SANS Technology Institute, Internet Storm Center, https://isc.sans.edu',
                license='https://creativecommons.org/licenses/by-nc-sa/2.5/',
                selection='IPv4 within selected RIS routes, at least ten reporting targets. One row per IP with most targets.',
                fields=['ip','targets','reports','destination_port','protocol'], checked=checked,
                rows=[[ip,*r] for ip,r in sorted(best.items(),key=lambda item:item[1],reverse=True)])

def fetch(url):
    return urlopen(Request(url,headers={'User-Agent':'CoolCode ASN Canada'}),timeout=120)

def member_list(value):
    if isinstance(value,list):
        return {int(x) for x in value}
    return {int(n) for n in re.findall(r'AsnSingle\((\d+)\)',value)}

def prefix_counts(family, roster):
    counts = {asn:{} for asn in roster}
    stamp = None
    lines = 0
    with fetch(RIS.format(family)) as response, gzip.GzipFile(fileobj=response) as stream:
        for raw in stream:
            line = raw.decode('ascii',errors='replace').strip()
            if line.startswith('% This file was generated at'):
                stamp = datetime.strptime(line.removeprefix('% This file was generated at ').rstrip('.'),'%a %b %d %H:%M:%S UTC %Y').date().isoformat()
            if not line or line.startswith('%'):
                continue
            asn, prefix, peers = line.split()
            if not asn.isdecimal() or int(asn) not in roster or int(peers) < 10:
                continue
            net = ip_network(prefix)
            if net.version != family:
                raise ValueError('Unexpected address family')
            if not net.prefixlen:
                continue
            routes = counts[int(asn)]
            routes[net] = max(routes.get(net, 0), int(peers))
            lines += 1
    if not stamp or not lines:
        raise ValueError('Missing dated RIS origins')
    return stamp,counts

def visibility(rows):
    """Compare country-report routing and RIS snapshots without mixing their dates."""
    routed = {r[0] for r in rows if r[2]}
    v4 = {r[0] for r in rows if r[3]}
    v6 = {r[0] for r in rows if r[4]}
    observed = v4 | v6
    canonical = json.dumps(json.loads(json.dumps(rows)), ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)
    return dict(ipv4=len(v4), ipv6=len(v6), either=len(observed), both_sources=len(routed & observed),
                registry_only=sorted(routed - observed), ris_only=sorted(observed - routed),
                rows_sha256=sha256((canonical + '\n').encode()).hexdigest())


def main():
    with fetch(COUNTRY) as r:
        query=json.load(r)['data']
    c = query['countries'][0]
    routed = member_list(c['routed'])
    roster = routed | member_list(c['non_routed'])
    if len(roster) != c['stats']['registered'] or len(routed) != c['stats']['routed'] or len(roster) < 1000:
        raise ValueError('Country-ASN cardinalities do not reconcile')
    with fetch(NAMES) as response:
        names = {}
        for line in response:
            num,sep,rest = line.decode('utf-8',errors='replace').strip().partition(' ')
            if sep and num.isdecimal() and int(num) in roster:
                names[int(num)] = re.sub(r', [A-Z]{2}$','',rest)
    with ThreadPoolExecutor(2) as executor:
        v4,v6 = executor.map(lambda family:prefix_counts(family,roster),[4,6])
    rows, routes = [], {}
    for n in sorted(roster):
        families = [v4[1][n], v6[1][n]]
        hist = [Counter(net.prefixlen for net in fam) for fam in families]
        rows.append([n,names.get(n,''),n in routed,*hist,coverage(families[0]),str(coverage(families[1]))])
        if any(families):
            routes[n] = [[str(net),fam[net]] for fam in families for net in sorted(fam)]
    all4, all6 = ([net for group in family[1].values() for net in group] for family in (v4,v6))
    with fetch(FEED) as stream:
        reports = evidence(stream, all4)
    status={'retrieved':datetime.now(timezone.utc).date().isoformat(),'registry':query['query_time'][:10],
            'v4':v4[0],'v6':v6[0],'count':len(roster),'routed':len(routed),'min_peers':10,
            'addresses4':coverage(all4),'addresses6':str(coverage(all6))}
    status['visibility'] = visibility(rows)
    history = announcement_history.update(ROOT,status,rows)
    if status['v4'] != status['v6']:
        print('::warning::Retaining national history until both RIS families share a date')
    ROOT.mkdir(parents=True,exist_ok=True)
    try:
        meta,groups = footprint.collect(fetch,routes,status)
    except Exception as error:
        # The comparison has its own route date and denominator. Never mix editions.
        path = ROOT/'footprint.json'
        if not path.exists():
            raise
        meta = json.loads(path.read_text())
        meta['retained'] = True
        path.write_text(json.dumps(meta,indent=2)+'\n')
        print(f'::warning::Retained earlier IPv4 comparison after source error: {error}')
    else:
        footprint.save(ROOT,meta,groups)
    for name,obj in [('networks',rows),('routes',routes),('reports',reports),('status',status),('history',history)]:
        (ROOT/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')

if __name__=='__main__':
    main()
