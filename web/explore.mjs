import {get,node,table,link,fmt,csv} from './ui.mjs';
import {parseIP,address,route,covers,sample,units} from './model.mjs';

import {description,caution,status,headline,protocol,observation} from './dshield.mjs';

let fileDate, routes=[], reports=[], selected, page=0, visible=[];
const pageSize=20;
const covering=ip=>routes.filter(r=>covers(r,ip)).sort((a,b)=>b.length-a.length);
function evidenceBox(box, title, hit, reason) {
 box.className='signal'+(hit?' review':'');
 box.replaceChildren(node('p','DShield firewall reports · File updated '+fileDate+' UTC','signal-date'),node('h3',title));
 if(hit){
  box.append(node('p',observation(hit),'observation'),node('p',description),node('p',caution),node('strong',status));
 }else{
  box.append(node('p',reason));
 }
}
const networkLink=r=>link('AS'+r.asn,'?network='+r.asn);
function pick(ip){
 const b=node('button',ip);
 b.type='button';
 b.onclick=()=>{get('ip').value=ip;lookup();get('answer').focus();get('lookup').scrollIntoView()};
 return b;
}
function lookup(){
 const ip=parseIP(get('ip').value),out=get('answer');
 out.replaceChildren();
 history.replaceState(null,'',location.pathname+location.search+(ip?'#ip='+encodeURIComponent(address(ip.family,ip.value)):'#lookup'));
 if(!ip){out.textContent='Enter one IPv4 address or a hexadecimal IPv6 address without a prefix length.';return}
 const value=address(ip.family,ip.value),encoded=encodeURIComponent(value);
 const found=covering(ip),hit=reports.find(r=>r[0]===value);
 out.append(node('h3',value),node('p',found.length?'Covering announcements, most specific first. Other origins may exist outside this snapshot.':'No covering announcement in this Canadian snapshot.'));
 for(const r of found){
  const p=node('p');p.append(networkLink(r),' · '+r.cidr+' · '+fmt(r.peers)+' RIS peers');out.append(p);
 }
 const box=node('div');
 const reason=ip.family===6?'This DShield extract covers IPv4 only.':!found.length?'This IP falls outside the Canadian IPv4 ranges we checked.':
  'This address had no match in our sample. Reports may fall below our 10-target minimum or outside this daily file. A missing match cannot establish safety or blocklist status.';
 evidenceBox(box,hit?'Possible scanning or abuse worth checking':'No DShield match in this snapshot',hit,reason);
 box.append(node('p',null,'actions'));
 box.lastChild.append(link('How to read these reports','#evidence'));
 out.append(box);
 const links=node('p',null,'actions');
 links.append(link('IP Snapshot · exposure','https://coolcode.ca/ipsnapshot/#ip='+encoded),link('RPKI Guard · routing','https://coolcode.ca/rpkiguard/#ip='+encoded));
 if(ip.family===4)links.append(link('DShield · IP history','https://isc.sans.edu/ipinfo/'+encoded));
 links.append(link('AbuseIPDB · community reports','https://www.abuseipdb.com/check/'+encoded));
 out.append(links,node('p','Open ports describe exposure. Routing permissions describe who can announce a range. Check dates and independent evidence before drawing conclusions.','fine'));
}
function showReports(){
 const subset=reports.filter(r=>!get('only').checked||r.origins.some(o=>o.asn===selected));
 get('reportCount').textContent=fmt(subset.length)+' matching source '+(subset.length===1?'address':'addresses')+'. Choose an IP for context and follow-up checks.';
 table('reports',['Source IP','Covering ASNs','Distinct target IPs','Reports','Destination port','Protocol'],subset.map(r=>{
  const origins=node('span');
  for(const asn of new Set(r.origins.map(o=>o.asn)))origins.append(networkLink({asn}),' ');
  return [pick(r[0]),origins,fmt(r[1]),fmt(r[2]),r[3]||'Unspecified',protocol(r[4])];
 }));
}
function fields(r){return [r.cidr,address(r.family,r.start),address(r.family,r.end),String(r.size),r.peers,sample(r)]}
function showRanges(){
 const start=page*pageSize;
 get('rangeCount').textContent=visible.length?'Showing '+fmt(start+1)+'–'+fmt(Math.min(start+pageSize,visible.length))+' of '+fmt(visible.length)+' announcements.':'No ranges match the selected network, family and text.';
 get('prev').disabled=!page;get('next').disabled=start+pageSize>=visible.length;get('download').disabled=!visible.length;
 table('ranges',['Prefix','First to last address','Size','RIS peers','Example IP'],visible.slice(start,start+pageSize).map(r=>{
  const [cidr,first,last,,peers,ip]=fields(r);
  return [cidr,first+' – '+last,r.family===4?fmt(r.size)+' addresses':units(r.size)+' (/64 units)',peers,pick(ip)];
 }));
}
export function select(row){
 selected=row?.[0];page=0;
 const family=get('family').value,term=get('range').value.trim().toLowerCase();
 visible=routes.filter(r=>r.asn===selected&&(family==='both'||family==='v'+r.family)&&r.cidr.includes(term));
 get('space').textContent=row?'Exact IPv6 span: '+BigInt(row[6]).toLocaleString('en-CA')+' addresses. One /64 contains 2⁶⁴ addresses.':'';
 const local=reports.filter(r=>r.origins.some(o=>o.asn===selected));
 const signals=get('signals');signals.replaceChildren();
 signals.hidden=!row;
 if(row){
  const reason=row[5] ? description+' No address met that threshold in this sample. Lower-volume activity and other days may be missing. Safety and blocklist status remain unknown.' :
   'This snapshot has no visible IPv4 ranges for this network to check. DShield coverage here is limited to IPv4.';
  evidenceBox(signals,headline(local.length),local[0],reason);
  const jump=link(local.length?'See reports for AS'+selected:'How DShield reporting works','#evidence');
  jump.onclick=()=>{get('only').checked=Boolean(local.length);showReports()};
  const actions=node('p',null,'actions');
  if(local.length){
   if(local.length>1) signals.querySelector('.observation').prepend('The address with the most reporting targets is shown here. ');
   actions.append('Inspect',pick(local[0][0]));
  }
  actions.append(jump);
  signals.append(actions);
 }
 showRanges();showReports();
}
export function setup(state,raw,feed){
 fileDate=feed.updated.slice(0,10);
 routes=Object.entries(raw).flatMap(([asn,list])=>list.map(pair=>route(Number(asn),pair)));
 reports=feed.rows.map(row=>Object.assign(row,{origins:covering(parseIP(row[0]))}));
 get('coverage').textContent='Across all registrations, the visible ranges cover '+fmt(state.addresses4)+' distinct IPv4 addresses and the equivalent of '+units(state.addresses6)+' IPv6 /64s. Shared space counts once here and can appear under multiple ASNs below.';
 get('reportDate').textContent='DShield daily file updated '+feed.updated.replace('T',' ').replace('Z',' UTC')+'. We checked '+fmt(feed.checked)+' source, port and protocol rows for this weekly edition.';
 get('only').onchange=showReports;
 get('prev').onclick=()=>{page--;showRanges()};
 get('next').onclick=()=>{page++;showRanges()};
 get('download').onclick=()=>csv('AS'+selected+'-ranges',['CIDR','First','Last','Addresses','RIS peers','Example IP'],visible.map(fields));
 get('answer').tabIndex=-1;
 get('find').onsubmit=e=>{e.preventDefault();lookup()};
 const initial=new URLSearchParams(location.hash.slice(1)).get('ip');
 if(['#evidence','#directory','#lookup'].includes(location.hash))requestAnimationFrame(()=>get(location.hash.slice(1))?.scrollIntoView());
 if(initial){get('ip').value=initial;lookup();requestAnimationFrame(()=>get('lookup').scrollIntoView())}
}
