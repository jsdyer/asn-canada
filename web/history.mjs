import {get,node,options,fmt,table,csv} from './ui.mjs';
import {checkHistory,mergeDates,stale,exportRows} from './history-model.mjs';

const title=get('history-title'), panel=get('history'), mode=get('history-mode');
const from=get('history-from'), to=get('history-to');
const ixPath='/ix-ledger/data/membership-history.json';
const sources={ris:'./data/history.json',ix:ixPath};
const labels={both:'Both on shared dates',ris:'Announced ASNs',ix:'Exchange memberships'};
const pretty=new Intl.DateTimeFormat('en-CA',{dateStyle:'medium',timeZone:'UTC'});
const day=s=>pretty.format(new Date(s));
let series, started=false;

function card(key,label,explanation,first,last) {
  const el=node('article'), change=last[key]-first[key];
  const delta=change===0?'No change':fmt(Math.abs(change))+(change>0?' more':' fewer');
  el.append(node('h3',label),node('strong',delta,'history-delta'));
  const max=Math.max(first[key],last[key]);
  for (const row of [first,last]) {
    const line=node('div',null,'history-line');
    const track=node('span',null,'history-track');
    track.setAttribute('aria-hidden','true');
    track.style.setProperty('--amount',100*row[key]/max+'%');
    line.append(node('span',day(row.date)),track,node('b',fmt(row[key])));
    el.append(line);
  }
  el.append(node('p',explanation));
  return el;
}

function render() {
  const rows=series[mode.value].filter(row=>from.value<=row.date && row.date<=to.value);
  const a=rows[0], b=rows.at(-1), cards=get('history-cards');
  const ris=mode.value!=='ix', ix=mode.value!=='ris';
  cards.replaceChildren();
  if (ris) cards.append(card('announced','Canadian ASNs announcing routes',
    'Each Canadian-registered network number counts once if at least 10 RIPE RIS peers saw a qualifying IPv4 or IPv6 announcement.',a,b));
  if (ix) cards.append(card('memberships','Canadian exchange memberships',
    'Each listing counts once per exchange. One network at three exchanges counts three times. Networks registered abroad are included.',a,b));
  get('history-warning').textContent=ris && ix?
    'These totals cover different groups. They cannot show whether the same networks joined an exchange or why either count changed.':'';
  const jump=get('history-ix');
  jump.hidden=!ix;
  if (ix) jump.href='/ix-ledger/?'+new URLSearchParams({from:a.date,to:b.date})+'#main';
  get('history-count').textContent='View '+rows.length+' dated records';
  const columns=[['date','Observation date']];
  if (ris) columns.push(['announced','Announced ASNs'],['registry','Registry date'],['registered','Registered ASNs']);
  if (ix) columns.push(['memberships','Memberships'],['distinct_asns','Distinct member ASNs'],['exchanges','Exchanges']);
  table('history-table',columns.map(c=>c[1]),rows.map(row=>columns.map(([key])=>
    typeof row[key]==='number'?fmt(row[key]):row[key])));
  get('history-csv').onclick=()=>csv('canada-'+mode.value+'-'+a.date+'-'+b.date,
    ['Observation date','Registry date','RIS retrieval date','Canadian registrations',
     'Canadian ASNs announcing to 10+ peers','Canadian exchange memberships',
     'Canadian exchanges','Distinct listed ASNs worldwide'],exportRows(rows));
}

function chooseMode() {
  const rows=series[mode.value];
  const pairs=rows.map(r=>[r.date,day(r.date)]);
  options('history-from',pairs.slice(0,-1),pairs[0][0]);
  options('history-to',pairs.slice(1),pairs.at(-1)[0]);
  render();
}
mode.onchange=chooseMode;
from.onchange=()=>{
  if (from.value>=to.value) to.selectedIndex=from.selectedIndex;
  render();
};
to.onchange=()=>{
  if (to.value<=from.value) from.selectedIndex=to.selectedIndex;
  render();
};

async function read(source) {
  try {
    const response=await fetch(sources[source],{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error('History unavailable');
    return checkHistory(await response.json(),source);
  } catch {
    return [];
  }
}
async function load() {
  get('history-retry').hidden=true;
  get('history-status').textContent='Checking national totals…';
  const [ris,ix]=await Promise.all(['ris','ix'].map(read));
  const both=mergeDates(ris,ix);
  series={both,ris,ix};
  const available=Object.keys(labels).filter(key=>series[key].length>=2);
  const today=new Date().toISOString().slice(0,10);
  const note=[];
  for (const [name,rows] of [['RIPE RIS',ris],['IX Ledger',ix]]) {
    if (rows.length<2) note.push(name+' history unavailable for comparison.');
    else {
      const date=rows.at(-1).date;
      note.push(name+' through '+day(date)+(stale(date,today)?' (over two weeks old).':'.'));
    }
  }
  if (both.length>=2) {
    note.push(both.length+' dates in common. Only exact dates match.');
    if (stale(both.at(-1).date,today)) note.push('The last shared day is over two weeks old.');
  }
  else if (available.length===2) note.push('Fewer than two shared dates. Explore the histories separately.');
  get('history-status').textContent=note.join(' ');
  get('history-retry').hidden=ris.length>=2 && ix.length>=2;
  get('history-result').hidden=!available.length;
  if (!available.length) return;
  options('history-mode',available.map(key=>[key,labels[key]]),available[0]);
  chooseMode();
}
get('history-retry').onclick=load;
function openPanel() {
  panel.hidden=location.hash!=='#history';
  if (panel.hidden) return;
  if (!started) {started=true;load()}
  title.focus({preventScroll:true});
  requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
}
addEventListener('hashchange',openPanel);
openPanel();
