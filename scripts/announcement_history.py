"""National totals only. One comparable observation per shared IPv4/IPv6 RIS day."""
from datetime import date
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT/'web/data'
PEERS = 10


def iso(value):
    if not isinstance(value,str) or date.fromisoformat(value).isoformat()!=value:
        raise ValueError('Expected a calendar date in YYYY-MM-DD')
    return value


def count(status, rows):
    retrieved = iso(status['retrieved'])
    if max(iso(status[k]) for k in ('registry','v4','v6')) > retrieved:
        raise ValueError('Source edition later than retrieval')
    if status['min_peers'] != PEERS:
        raise ValueError('Review a changed RIS threshold before combining editions')
    seen = set()
    routed = announced = 0
    for row in rows:
        if len(row) not in (5,7) or type(row[2]) is not bool:
            raise ValueError('Unknown network row layout')
        number = row[0]
        if type(number) is not int or not 0 < number < 2**32 or number in seen:
            raise ValueError('Duplicate or invalid registration')
        seen.add(number)
        for histogram, limit in ((row[3],32),(row[4],128)):
            if not isinstance(histogram,dict) or any(
                    not 0 < int(length) <= limit or type(value) is not int or value <= 0
                    for length,value in histogram.items()):
                raise ValueError('Invalid announcement histogram')
        routed += row[2]
        announced += bool(row[3] or row[4])
    if len(seen)!=status['count'] or routed!=status['routed'] or not announced:
        raise ValueError('Network totals disagree with RIPEstat status or no announcements remain')
    if status['v4'] != status['v6']:
        return None
    return dict(date=status['v4'],registry=status['registry'],retrieved=retrieved,
                registered=len(seen),announced=announced)


def validate(history):
    if history.get('schema')!=1 or history.get('min_peers')!=PEERS or not history.get('rows'):
        raise ValueError('Unexpected announcement history format')
    last = {}
    for row in history['rows']:
        if set(row) != {'date','registry','retrieved','registered','announced'}:
            raise ValueError('Unexpected fields in national history')
        if (max(iso(row['date']),iso(row['registry']))>iso(row['retrieved'])
                or row['date']<=last.get('date','')
                or any(row[key]<last.get(key,'') for key in ('registry','retrieved'))
                or any(type(row[k]) is not int for k in ('registered','announced'))
                or not 0<row['announced']<=row['registered']):
            raise ValueError('Invalid date order or national totals')
        last=row
    if (history.get('count')!=len(history['rows']) or history.get('latest')!=last['date']
            or history.get('retrieved')!=last['retrieved']):
        raise ValueError('Announcement history metadata disagrees with retained rows')
    return history


def append(history, observation):
    """A second run for the same RIS day replaces that day, never adds a point."""
    if observation is None:
        return validate(history)
    rows=history['rows']
    if rows and observation['date']==rows[-1]['date']:
        if any(observation[k]<rows[-1][k] for k in ('registry','retrieved')):
            raise ValueError('Older same-day edition')
        rows=rows[:-1]
    return validate(dict(history,rows=[*rows,observation],count=len(rows)+1,
                         latest=observation['date'],retrieved=observation['retrieved']))


def update(data, status, networks):
    previous=validate(json.loads((data/'history.json').read_text()))
    return append(previous,count(status,networks))


def verify(data):
    status, networks, history = [json.loads((data/(name+'.json')).read_text())
                                 for name in ('status','networks','history')]
    latest=count(status,networks)
    routes=json.loads((data/'routes.json').read_text())
    expected={str(row[0]) for row in networks if row[3] or row[4]}
    if set(routes)!=expected or any(not entries for entries in routes.values()):
        raise ValueError('Directory and published route coverage disagree')
    last=validate(history)['rows'][-1]
    if latest is not None and latest!=last:
        raise ValueError('Latest announcement history and directory disagree')
    if last['retrieved']>status['retrieved'] or last['date']>max(status['v4'],status['v6']):
        raise ValueError('Announcement history is ahead of the directory')


def backfill():
    """Print a reproducible aggregate from the local mainline. Never edit the archive."""
    path='web/data/networks.json'
    commits=subprocess.check_output(['git','log','--first-parent','--reverse','--format=%H',
                                    '--',path,'web/data/status.json'],cwd=ROOT,text=True).splitlines()
    history=dict(schema=1,min_peers=PEERS,rows=[])
    for commit in commits:
        def load(name):
            return json.loads(subprocess.check_output(['git','show',f'{commit}:web/data/{name}.json'],cwd=ROOT))
        history=append(history,count(load('status'),load('networks')))
    return validate(history)


if __name__=='__main__':
    print(json.dumps(backfill(),separators=(',',':')))
