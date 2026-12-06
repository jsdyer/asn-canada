"""Intersect distinct IPv4 space with bulk labels. Publish ASN totals only."""
from bisect import bisect_right
from collections import Counter, defaultdict
import csv
from datetime import datetime
import gzip
import hashlib
from ipaddress import collapse_addresses, ip_network, IPv4Address
import json
from pathlib import Path
import re
from socket import inet_aton
import tempfile

DB = 'https://db-ip.com/db/download/ip-to-city-lite'
NRO = 'https://ftp.ripe.net/pub/stats/ripencc/nro-stats/latest/nro-delegated-stats'
UNKNOWN = 'Unlabelled'
SHARDS = 16


def segments(routes):
    """Split at every origin boundary. A shared address counts once per origin."""
    events = defaultdict(list)
    for asn, records in routes.items():
        nets = (ip_network(p) for p, _ in records if ':' not in p)
        for net in collapse_addresses(nets):
            events[int(net.network_address)].append((str(asn), True))
            events[int(net.broadcast_address)+1].append((str(asn), False))
    active, result, prev = set(), [], 0
    for pos in sorted(events):
        if active:
            result.append((prev, pos, tuple(active)))
        for key, add in events[pos]:
            (active.add if add else active.remove)(key)
        prev = pos
    return result


def distribute(spans, totals, records):
    ends = [end for _,end,_ in spans]
    previous = 0
    for start, end, labels in records:
        if start < previous or end <= start or end > 2**32:
            raise ValueError('Unordered, overlapping or invalid bulk range')
        previous = end
        i = bisect_right(ends, start)
        while i < len(spans) and spans[i][0] < end:
            a,b,origins = spans[i]
            count = min(end,b)-max(start,a)
            for key in origins:
                for group,label in labels.items():
                    totals[key][group][label] += count
            i += 1


def places(stream):
    for row in csv.reader(stream):
        if ':' in row[0]:
            return
        start,end,_,country,region,city,_,_ = row
        country = country if country and country != 'ZZ' else UNKNOWN
        if country == 'CA':
            area = region or 'Canada, region unknown'
        else:
            area = 'Outside Canada' if country != UNKNOWN else UNKNOWN
        town = ', '.join(filter(None,[city,region,country])) if city and country != UNKNOWN else UNKNOWN
        yield (int.from_bytes(inet_aton(start),'big'),int.from_bytes(inet_aton(end),'big')+1,
               dict(regions=area,cities=town,countries=country))


def registry(stream, metadata):
    header = next(stream).strip().split('|')
    if header[:2] != ['2','nro']:
        raise ValueError('Invalid NRO header')
    metadata['registry'] = datetime.strptime(header[2],'%Y%m%d').date().isoformat()
    expected, seen = None, 0
    for line in stream:
        fields = line.rstrip().split('|')
        if fields[2] != 'ipv4':
            continue
        if fields[5] == 'summary':
            expected = int(fields[4])
            continue
        seen += 1
        if fields[6] not in ('assigned','allocated'):
            continue
        date = fields[5]
        decade = date[:3]+'0s' if re.fullmatch(r'(19|20)\d{6}',date) else UNKNOWN
        start = int(IPv4Address(fields[3]))
        yield start,start+int(fields[4]),dict(decades=decade)
    if seen != expected or not seen:
        raise ValueError('Incomplete NRO IPv4 file')


def compact(counts, total, cities=False):
    counts = counts.copy()
    missing = total-sum(counts.values())
    if missing < 0:
        raise ValueError('Address counted twice')
    missing += counts.pop(UNKNOWN,0)
    rows = sorted(counts.items(),key=lambda pair:(-pair[1],pair[0]))
    if cities:
        rows = [r for r in rows if r[1]>=256][:10]
        remainder = total-missing-sum(n for _,n in rows)
        if remainder:
            rows.append(('Other city labels',remainder))
    if missing:
        rows.append((UNKNOWN,missing))
    return dict(rows)


def aggregate(routes, geo, nro, metadata):
    spans = segments(routes)
    sizes = Counter()
    for a,b,origins in spans:
        for key in origins:
            sizes[key] += b-a
    totals = defaultdict(lambda:defaultdict(Counter))
    distribute(spans, totals, places(geo))
    distribute(spans, totals, registry(nro,metadata))
    if not sizes or not any(v['regions'] for v in totals.values()):
        raise ValueError('No matching IPv4 data')
    return {key:dict(total=n,**{g:compact(totals[key][g],n,g=='cities')
                               for g in ('regions','cities','countries','decades')})
            for key,n in sizes.items()}


def edition(page):
    match = re.search(r'https://download\.db-ip\.com/free/dbip-city-lite-(\d{4}-\d\d)\.csv\.gz',page)
    if not match:
        raise ValueError('Missing DB-IP CSV edition')
    hashes = re.findall(r'SHA1SUM</dt>\s*<dd[^>]*>([a-f0-9]{40})',page[:match.start()])
    if not hashes:
        raise ValueError('Missing DB-IP checksum')
    return match.group(),match[1],hashes[-1]


def collect(fetch, routes, status):
    with fetch(DB) as response:
        url,month,expected = edition(response.read().decode())
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/'places.csv'
        digest = hashlib.sha1()
        with fetch(url) as response, gzip.GzipFile(fileobj=response) as src, path.open('wb') as dst:
            while chunk := src.read(1024*1024):
                digest.update(chunk)
                dst.write(chunk)
        if digest.hexdigest() != expected:
            raise ValueError('DB-IP CSV checksum mismatch')
        with fetch(NRO) as response:
            raw = response.read()
        meta = dict(routes=status['v4'], month=month, csv=url, sha1=expected,
                    nro_sha256=hashlib.sha256(raw).hexdigest(), shards=SHARDS, retained=False)
        with path.open(encoding='utf-8',newline='') as geo:
            rows = aggregate(routes,geo,iter(raw.decode().splitlines()),meta)
    return meta,rows


def save(root,meta,rows):
    for i in range(meta['shards']):
        shard = {k:v for k,v in rows.items() if int(k)%meta['shards']==i}
        payload = json.dumps(shard,ensure_ascii=False,separators=(',',':'))
        (root/f'footprint-{i}.json').write_text(payload+'\n',encoding='utf-8')
    (root/'footprint.json').write_text(json.dumps(meta,indent=2)+'\n')
