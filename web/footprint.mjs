import {registrationLabel} from './compare.mjs';
import {showPair,resetPair} from './paired.mjs';
import {get,node,options,data,fmt,csv,initial} from './ui.mjs';

const notes = {
 regions:'DB-IP assigns a province or territory to many Canadian ranges. A provider may use one central location for addresses spread across a much larger area.',
 countries:'A Canadian registration can announce ranges that DB-IP places in several countries. Routing and estimated location answer different questions.',
 cities:'These are DB-IP labels. Many addresses can share a default location. Neighbourhood labels stay separate. We show up to ten labels with at least 256 addresses each and pool the rest.',
 decades:'The registry date belongs to the allocation or assignment covering the addresses. It can predate a transfer. It cannot tell you when this network began using a range.'
};
const countries = new Intl.DisplayNames(['en-CA'],{type:'region'});
const shards = new Map();
let meta, roster, generation=0;
export function percent(n,total){
 const p=100*n/total;
 return p>0 && p<0.1 ? '<0.1%' : p<100 && p>99.9 ? '>99.9%' : p.toFixed(1)+'%';
}
function label(group,key){
 return group==='countries' && /^[A-Z]{2}$/.test(key) ? countries.of(key)+' ('+key+')' : key;
}
async function read(asn,source){
 const id=asn%source.shards;
 if(!shards.has(id)) shards.set(id,data('footprint-'+id));
 return (await shards.get(id))[asn];
}
export function setupFootprint(rows,changed){
 roster=rows;
 const compare=rows.filter(r=>r[5]).sort((a,b)=>b[5]-a[5]);
 options('compare',[['','One network'],...compare.map(r=>[r[0],registrationLabel(r)])],initial.get('compare')??(initial.size?'':'577'));
 if(Object.hasOwn(notes,initial.get('breakdown')))get('breakdown').value=initial.get('breakdown');
 for(const id of ['compare','breakdown'])get(id).onchange=changed;
}
function finding(asn,counts,group){
 if(!counts)return '';
 const entries=Object.entries(counts[group]).filter(([k])=>!['Other city labels','Unlabelled','Outside Canada','Canada, region unknown'].includes(k));
 if(!entries.length)return '';
 const [key,n]=entries[0], share=percent(n,counts.total);
 if(group==='decades')return 'The largest share of AS'+asn+' space with a dated record falls in the '+key+' ('+share+' of all addresses).';
 return 'DB-IP places '+share+' of AS'+asn+' addresses under '+label(group,key)+', the largest named '+({regions:'Canadian region',cities:'city label',countries:'country or territory'})[group]+' in this view.';
}
function chart(network,counts,group,exportRows){
 const box=node('section',null,'where-chart');
 box.append(node('h4','AS'+network[0]+' · '+(network[1]||'Unnamed')));
 if(!counts){box.append(node('p','No IPv4 breakdown for this network in the matched edition.'));return box}
 box.append(node('p',fmt(counts.total)+' distinct IPv4 addresses','where-total'));
 const entries=Object.entries(counts[group]);
 if(group==='decades')entries.sort(([a],[b])=>a.localeCompare(b));
 const list=node('ul');
 for(const [key,n] of entries){
  const name=label(group,key), value=percent(n,counts.total);
  exportRows.push([network[0],group,name,n,counts.total]);
  const item=node('li'),line=node('div',null,'where-row'),track=node('div',null,'where-track'),fill=node('i');
  line.append(node('span',name),node('span',fmt(n)+' · '+value));
  fill.style.width=(100*n/counts.total)+'%';
  track.append(fill);track.setAttribute('aria-hidden','true');
  item.append(line,track);list.append(item);
 }
 box.append(list);
 if(entries.length>5){
  const button=node('button');button.type='button';
  let open=false;
  function toggle(){
   for(const item of [...list.children].slice(5))item.hidden=!open;
   button.textContent=open?'Show fewer rows':'Show all '+entries.length+' rows';
   button.setAttribute('aria-expanded',String(open));
  }
  button.onclick=()=>{open=!open;toggle()};toggle();box.append(button);
 }
 return box;
}
export async function footprint(row){
 const token=++generation;
 const out=get('where-results'),download=get('where-csv');
 resetPair();
 get('a-total').textContent=get('b-total').textContent='';
 get('individual').hidden=true;
 download.hidden=true;
 out.replaceChildren();
 get('where-finding').textContent='';
 get('where-date').textContent='';
 get('where-note').textContent='';
 if(!row)return;
 const group=get('breakdown').value;
 const other=roster.find(r=>String(r[0])===get('compare').value);
 const networks=other && other!==row?[row,other]:[row];
 get('where-note').textContent=notes[group];

 get('where-date').textContent='Loading the matched edition…';
 try{
  meta??=data('footprint');
  const source=await meta;
  const results=await Promise.all(networks.map(r=>read(r[0],source)));
  if(token!==generation)return;
  const exported=[];
  const paired=networks.length===2&&results.every(x=>x?.total>0);
  const individual=get('individual');
  individual.hidden=false;
  individual.open=!paired;
  if(paired)showPair(networks,results,group,label);
  else get('where-finding').textContent=finding(row[0],results[0],group);
  get('a-total').textContent=results[0]?fmt(results[0].total)+' IPv4 addresses':'IPv4 breakdown unavailable';
  get('b-total').textContent=networks.length===1?'Choose a second network to compare.':
    results[1]?fmt(results[1].total)+' IPv4 addresses':'IPv4 breakdown unavailable';
  out.replaceChildren(...networks.map((r,i)=>chart(r,results[i],group,exported)));
  get('where-date').textContent=(source.retained?'Earlier comparison retained after a failed refresh. ':'')+
   'RIS ranges '+source.routes+' · DB-IP '+source.month+' · Registry '+source.registry+'.';
  download.hidden=!exported.length;
  download.onclick=()=>csv('AS'+row[0]+'-'+group,['ASN','Grouping','Label','Addresses','Network total','RIS date','DB-IP month','NRO edition','Attribution'],
   exported.map(r=>[...r,source.routes,source.month,source.registry,'Adapted from RIPE RIS, NRO and DB-IP City Lite https://db-ip.com (CC BY 4.0)']));
 }catch{
  meta=null;shards.clear();
  if(token===generation)get('where-date').textContent='The comparison could not be loaded. The route directory and individual lookup still work.';
 }
}
