import {align} from './distribution.mjs';
import {get,node,fmt,initial} from './ui.mjs';
let counts=initial.get('unit')==='count';
let draw,open=false;

export function showUnits(){
  get('share').setAttribute('aria-pressed',String(!counts));
  get('counts').setAttribute('aria-pressed',String(counts));
}
export function unitParam(){
  return counts?'count':'';
}
export function setupUnits(update){
  showUnits();
  for(const id of ['share','counts'])get(id).onclick=()=>{
    counts=id==='counts';
    showUnits();
    if(draw)draw();
    update();
  };
}
export function resetPair(){
  draw=null;
  open=false;
  get('paired').hidden=true;
  get('units').hidden=true;
}
function share(value){
  if(value===0)return '0%';
  if(value<0.1)return '<0.1%';
  if(value>99.9&&value<100)return '>99.9%';
  return value.toFixed(1)+'%';
}
function line(row,i,limit,asn,total){
  const group=node('div',null,i?'measure b':'measure a');
  const track=node('div',null,'meter');
  const amount=row.values[i];
  const value=amount==null?'—':counts?fmt(amount):share(amount);
  const fill=node('i');
  fill.style.width=100*(amount??0)/limit+'%';
  track.append(fill);
  track.setAttribute('aria-hidden','true');
  const caption=node('strong',value);
  const description=amount==null?'Not listed separately':
    fmt(row.counts[i])+' addresses out of '+fmt(total);
  group.title='AS'+asn+' · '+description;
  group.append(node('span','AS'+asn+' ','sr'),caption,track);
  return group;
}
export function showPair(networks,data,group,label){
  const [a,b]=data;
  const names=networks.map(n=>'AS'+n[0]);
  const graph=get('graph');
  get('paired').hidden=get('units').hidden=false;
  draw=()=>{
    const {rows,largestGap:top,limit}=align(a,b,group,counts);
    let text='';
    if(top&&top.gap){
      const difference=Math.abs(top.gap);
      const gap=counts?fmt(difference)+(difference===1?' more address':' more addresses'):
        (difference<.1?'under 0.1':difference.toFixed(1))+(difference.toFixed(1)==='1.0'?' percentage point':' percentage points');
      text=label(group,top.key)+' · '+(counts?names[top.gap>0?0:1]+' has '+gap:
        share(top.values[0])+' vs. '+share(top.values[1])+' ('+gap+' apart)');
    }
    const note=get('pair-note');
    note.replaceChildren();
    if(text)note.append(node('b','Largest difference'),node('span',text));
    note.hidden=!text;
    const list=node('ul',null,'mirror');
    const header=node('div',null,'mirror-key');
    header.append(node('b',names[0],'a'),node('span',counts?'Addresses':'Share of network'),node('b',names[1],'b'));
    for(const row of rows){
      const li=node('li');
      li.append(node('span',label(group,row.key),'bucket'),line(row,0,limit,networks[0][0],a.total),line(row,1,limit,networks[1][0],b.total));
      if(row===top&&top.gap)li.className='highlight';
      list.append(li);
    }
    graph.replaceChildren(header,list);
    const more=get('expand'),cutoff=6;
    function expand(){
      for(const element of [...list.children].slice(cutoff))element.hidden=!open;
      more.hidden=rows.length<=cutoff;
      more.textContent=open?'Show fewer labels':'Show all '+rows.length+' labels';
      more.setAttribute('aria-expanded',String(open));
    }
    more.onclick=()=>{open=!open;expand()};
    expand();
    const groupText=group==='cities'?' A dash means the city may be pooled into other labels.':'';
    get('scale').textContent=(counts?'Each side runs from 0 to '+fmt(limit)+' addresses.':
      'Both sides run from 0 to 100% of each network’s IPv4 total.')+
      ' The largest difference compares named labels with known values on both sides.'+groupText;
  };
  draw();
}
