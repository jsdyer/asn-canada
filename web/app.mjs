import {setupFootprint,footprint} from './footprint.mjs?v=leaf1';
import {totals,pairUI,updatePair,registrationLabel} from './compare.mjs';
import {unitParam} from './paired.mjs';
import {get,node,options,data,fmt,stats,table,barlist,link,csv,initial,share,failure} from './ui.mjs?v=leaf1';
import {setup,select} from './explore.mjs';
import {matches,total,units} from './model.mjs';
let rows=[], filtered=[], preferred=initial.get('network')||'852';
const controls=['query','view','family','sort','network'];
let selected;
function sync(){
 updatePair(selected);
 share([...controls,'breakdown','compare'],unitParam());
}
function compare(){
 if(get('compare').value===preferred)get('compare').value='';
 footprint(selected);
 sync();
}
function setPair(a,b){
 preferred=String(a);
 get('query').value=get('range').value='';
 get('view').value='all';
 get('family').value='both';
 get('sort').value='asn';
 get('compare').value=String(b);
 render();
}
function render(){
 get('directory-query').value=get('query').value;
 filtered=matches(rows,get('query').value,get('view').value,get('family').value,get('sort').value);
 const old=preferred;options('network',filtered.map(r=>[r[0],registrationLabel(r)]),old);
 preferred=get('network').value;
 const row=filtered.find(r=>String(r[0])===preferred);
 selected=row;
 get('feedback').textContent=get('query').value.trim()?(filtered.length?
  fmt(filtered.length)+(filtered.length===1?' match':' matches')+' · Showing AS'+row[0]:
  'No match. Check the spelling or reset filters in the directory.'):'';
 get('network').disabled=!row;
 get('export').disabled=!row;
 get('title').textContent=row?'AS'+row[0]+' · '+(row[1]||'Unnamed registration'):'No matching network';
 get('meaning').textContent=row?(row[2]?'RIPEstat lists this registration as routed.':'RIPEstat lists this registration as unrouted.'):'Try another search or broaden the filters.';
 get('links').replaceChildren();
 if(row){
  stats([[fmt(row[5]),"Distinct IPv4 addresses"],[units(row[6]),"IPv6 /64 equivalents"],[fmt(total(row[3])),'Visible IPv4 prefixes'],[fmt(total(row[4])),'Visible IPv6 prefixes']]);
  const lengths=get('family').value==='v4'?[[4,row[3]]]:get('family').value==='v6'?[[6,row[4]]]:[[4,row[3]],[6,row[4]]];
  const bars=lengths.flatMap(([family,dist])=>Object.entries(dist).map(([len,num])=>['IPv'+family+' /'+len,num]));barlist('lengths',bars);
  if(!bars.length)get('lengths').textContent='No non-default prefix met the ten-peer threshold.';
  get('links').append(link('RIPEstat for AS'+row[0],'https://stat.ripe.net/AS'+row[0]),' · ',link('Published prefixes','https://stat.ripe.net/data/announced-prefixes/data.json?resource=AS'+row[0]));
 }else{stats([]);barlist('lengths',[])}
 select(row);compare();
 get('matches').textContent=fmt(filtered.length)+' registrations match. The table shows up to 100. The selector and CSV include every match.';
 table('records',['Network','Name','Registry visibility','IPv4 prefixes','IPv6 prefixes','IPv4 addresses','IPv6 /64 equivalents'],filtered.slice(0,100).map(r=>{
 const a=link('AS'+r[0],'?network='+r[0]);a.addEventListener('click',e=>{e.preventDefault();preferred=String(r[0]);render();get('title').scrollIntoView({block:'center'})});
 return [a,r[1]||'Unnamed',r[2]?'Routed':'Unrouted',fmt(total(r[3])),fmt(total(r[4])),fmt(r[5]),units(r[6])]
 }));
}
async function start(){const [state,list,routes,feed]=await Promise.all(['status','networks','routes','reports'].map(data));rows=list;setup(state,routes,feed);setupFootprint(rows,compare);
 totals(rows,state);
 pairUI(rows,{redraw:render,setPair,reset:()=>setPair(852,577),update:sync});
 get('loading').hidden=true;
 get('range').oninput=()=>select(rows.find(r=>String(r[0])===preferred));
 get('stamp').textContent=fmt(state.count)+' Canadian registrations · RIPEstat '+state.registry+' · IPv4 RIS '+state.v4+' · IPv6 RIS '+state.v6+' · Retrieved '+state.retrieved;
 if(state.visibility){
  const {both_sources,registry_only,ris_only}=state.visibility;
  get('stamp').append(' · '+fmt(both_sources)+' routed in both sources · '+fmt(registry_only.length)+' routed only in the country report · '+fmt(ris_only.length)+' visible only in RIS. The dates and observation criteria can differ.');
 }
 for(const id of controls.slice(0,-1)){const el=get(id),v=initial.get(id);if(v&&(id==='query'||[...el.options].some(o=>o.value===v)))el.value=v;el.addEventListener(id==='query'?'input':'change',render)}
 get('network').addEventListener('change',()=>{preferred=get('network').value;render()});
 get('export').onclick=()=>csv('canadian-asns',['ASN','Network','Routed in country report','IPv4 prefixes','IPv6 prefixes','Distinct IPv4 addresses','Distinct IPv6 addresses'],filtered.map(r=>[r[0],r[1],r[2],total(r[3]),total(r[4]),r[5],r[6]]));render();
 if(['#footprint','#profile','#ranges','#sources'].includes(location.hash))get(location.hash.slice(1)).scrollIntoView();
}
function highlight(){
 const hash=location.hash==='#ranges'?'#profile':location.hash.startsWith('#ip=')?'#lookup':location.hash;
 const links=[...document.querySelectorAll('.jump a')];
 const current=links.find(a=>a.hash===hash)||links[0];
 for(const a of links){
   if(a===current)a.setAttribute('aria-current','location');
   else a.removeAttribute('aria-current');
 }
}
window.addEventListener('hashchange',highlight);
highlight();
start().catch(error=>{failure(error);get('loading').hidden=false;get('loading').textContent=get('stamp').textContent});
