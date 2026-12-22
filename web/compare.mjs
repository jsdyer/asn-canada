import {get,node,link,fmt} from './ui.mjs';
import {familySummary} from './distribution.mjs';
import {unitParam,setupUnits} from './paired.mjs';

// Show the organization first on narrow screens. Full registry names
// including the handle remain in the profile, directory and name picker.
export function registrationLabel(row){
  const label=row[1]||'Unnamed registration';
  return 'AS'+row[0]+' · '+(label.split(' - ').slice(1).join(' - ')||label);
}
export function totals(rows,state){
  const n=familySummary(rows);
  const line=get('snapshot');
  const sameDay=state.v4===state.v6;
  const history=link('National history ↓','#history');
  const source=link(fmt(n.registered)+' registered','#sources');
  line.append(source,' · ');
  if(sameDay)line.append(fmt(n.announced)+' announcing · ');
  line.append(history);
  const summary=get('family-summary');
  if(!sameDay)return;
  const date=new Intl.DateTimeFormat('en-CA',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(state.v4));
  summary.append(node('p','RIPE RIS · '+date+' · '+fmt(n.announced)+' Canadian ASNs with visible announcements'));
  const track=node('div',null,'composition'),legend=node('ul');
  track.setAttribute('aria-hidden','true');
  for(const [label,value] of [['IPv4 only',n.only4],['Both families',n.both],['IPv6 only',n.only6]]){
    const segment=node('span');
    segment.style.flexGrow=value;
    track.append(segment);
    const item=node('li');
    item.append(node('b',fmt(value)),label);
    legend.append(item);
  }
  summary.append(track,legend,node('p','Counted once per ASN with at least one qualifying announcement seen by 10 or more peers. Registration list dated '+state.registry+'.','fine'));
}

export function pairUI(rows,{redraw,setPair,reset,update}){
  setupUnits(update);
  namePicker(rows,setPair);
  const presets=[
    ['TELUS & Bell',852,577],
    ['Rogers & Shaw',812,6327],
    ['Vidéotron & Cogeco',5769,7992]
  ];
  for(const [label,a,b] of presets){
    if(![a,b].every(id=>rows.some(r=>r[0]===id&&r[5])))continue;
    const button=node('button',label,'preset');
    button.dataset.a=a;button.dataset.b=b;
    button.onclick=()=>setPair(a,b);
    get('presets').append(button);
  }
  get('clear').onclick=reset;
  get('swap').onclick=()=>setPair(get('compare').value,get('network').value);
  get('directory-query').oninput=event=>{
    get('query').value=event.target.value;
    redraw();
  };
  get('search').onsubmit=e=>{
    e.preventDefault();
    const length=get('network').options.length;
    if(length===1){
      document.querySelector('#network').focus({preventScroll:true});
      get('footprint').scrollIntoView();
    }else{
      get('directory-query').focus({preventScroll:true});
      get('directory').scrollIntoView();
    }
  };
  get('copy-pair').onclick=async()=>{
    const url=pairURL();
    const field=get('copy-field');
    try{
      await navigator.clipboard.writeText(url);
      if(url===pairURL())get('copy-status').textContent='Link copied';
    }catch{
      if(url!==pairURL())return;
      field.value=url;field.hidden=false;field.select();
      get('copy-status').textContent='Copy the selected link';
    }
  };
}
function pairURL(){
  const url=new URL('./',location.href);
  for(const key of ['network','compare','breakdown']){
    if(get(key).value)url.searchParams.set(key,get(key).value);
  }
  if(unitParam())url.searchParams.set('unit',unitParam());
  url.hash='footprint';
  return url.href;
}
export function updatePair(row){
  const a=get('network').value,b=get('compare').value;
  get('copy-field').hidden=true;
  get('copy-status').textContent='';
  get('swap').disabled=!(row?.[5]&&b&&b!==a);
  get('copy-pair').disabled=!a;
  const note=get('selection-note');
  note.hidden=Boolean(row);
  if(!row){
    note.replaceChildren('No matching registration. Try a different name or ',link('reset the filters','#footprint'),'.');
    note.querySelector('a').onclick=e=>{e.preventDefault();get('clear').click()};
  }
  document.querySelectorAll('#presets button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.a===a&&btn.dataset.b===b)));
}

// Both inputs select from the same existing registry. The second slot uses
// only networks with a published IPv4 total. Keep this search out of the URL.
export function namePicker(rows,setPair){
  const dialog=get('choose'),input=get('name-filter'),list=get('choices');
  const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const items=rows.map(row=>({id:row[0],name:row[1]||'Unnamed registration',text:fold(row[1]||''),available:!!row[5]}));
  let second=false;
  function draw(){
    const q=fold(input.value).trim();
    const code=q.match(/^(?:as\s*)?(\d+)$/);
    const other=Number(get(second?'network':'compare').value);
    const matches=items.filter(item=>(!second||item.available)&&item.id!==other&&
      (code?item.id===Number(code[1]):item.text.includes(q)));
    get('choice-count').textContent=matches.length?
      fmt(matches.length)+(matches.length===1?' network':' networks')+
      (matches.length>25?' · First 25 shown. Type more to narrow the list.':''):
      'No other matching networks. Try a different name or number.';
    list.replaceChildren();
    for(const item of matches.slice(0,25)){
      const button=node('button');
      button.type='button';
      button.append(node('b','AS'+item.id),node('span',item.name));
      button.onclick=()=>{
        dialog.close();
        if(second){
          get('compare').value=String(item.id);
          get('compare').dispatchEvent(new Event('change'));
        }else setPair(item.id,get('compare').value);
      };
      list.append(button);
    }
    list.scrollTop=0;
  }
  for(const trigger of document.querySelectorAll('[data-choose]')){
    trigger.onclick=()=>{
      second=trigger.dataset.choose==='b';
      get('choose-title').textContent=second?'Choose network B':'Choose network A';
      get('choose-help').textContent=second?'Networks with a visible IPv4 total. The primary selection is excluded.':
        'Choosing a primary network clears directory filters. The second selection is excluded.';
      input.value='';
      draw();
      dialog.showModal();
      input.focus();
    };
  }
  get('close-picker').onclick=()=>dialog.close();
  input.oninput=draw;
  input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'&&list.childElementCount===1){e.preventDefault();list.firstChild.click()}
    if(e.key==='ArrowDown'){e.preventDefault();list.firstChild?.focus()}
  };
  list.onkeydown=e=>{
    if(e.key==='ArrowDown'){e.preventDefault();e.target.nextElementSibling?.focus()}
    if(e.key==='ArrowUp'){e.preventDefault();(e.target.previousElementSibling||input).focus()}
  };
}
