export function total(dist){return Object.values(dist).reduce((acc,v)=>acc+v,0)}
export function selectedCount(row,family){return (family==='v6'?0:total(row[3]))+(family==='v4'?0:total(row[4]))}
export function matches(rows,query,view,family,sort){
 const term=query.trim().replace(/^as\s*(?=\d)/i,'').toLowerCase();
 const filtered=rows.filter(r=>(!term||String(r[0])===term||r[1].toLowerCase().includes(term))&&(view==='all'||r[2]===(view==='yes'))&&(family==='both'||selectedCount(r,family)>0));
 return filtered.sort((a,b)=>(sort==='v4'?b[5]-a[5]:sort==='v6'?Number(BigInt(b[6])-BigInt(a[6])):sort==='size'?selectedCount(b,family)-selectedCount(a,family):sort==='name'?a[1].localeCompare(b[1]):0)||a[0]-b[0]);
}

// Keep all address arithmetic exact, including the last bit of IPv6.
export function parseIP(input){
 const s=input.trim();
 if(!s.includes(':')){
  const parts=s.split('.');
  if(parts.length!==4||parts.some(p=>! /^(0|[1-9]\d{0,2})$/.test(p)||Number(p)>255))return null;
  return {family:4,value:parts.reduce((a,n)=>a*256n+BigInt(n),0n)};
 }
 if(s.includes('.')||s.includes('%')||s.includes('[')||s.includes('/'))return null;
 try{
  // URL validates the IPv6 literal and compresses zero groups.
  if(!/^[\da-f:]+$/i.test(s))return null;
  const [a,b]=new URL('https://['+s+']/').hostname.slice(1,-1).split('::');
  const left=a?a.split(':'):[],right=b?b.split(':'):[];
  return {family:6,value:BigInt('0x'+[...left,...Array(8-left.length-right.length).fill('0'),...right].map(h=>h.padStart(4,'0')).join(''))};
 }catch{return null}
}
export function address(family,value){
 if(family===4)return [24n,16n,8n,0n].map(n=>String((value>>n)&255n)).join('.');
 const groups=value.toString(16).padStart(32,'0').match(/..../g);
 return new URL('https://['+groups.join(':')+']/').hostname.slice(1,-1);
}
export function route(asn,[cidr,peers]){
 const [ip,len]=cidr.split('/'),{family,value:start}=parseIP(ip);
 const size=1n<<BigInt((family===4?32:128)-Number(len));
 return {asn,cidr,peers,family,start,end:start+size-1n,size,length:Number(len)};
}
export const covers=(r,ip)=>r.family===ip.family&&ip.value>=r.start&&ip.value<=r.end;
export const sample=r=>address(r.family,r.start+(r.size>1n?1n:0n));
export function units(n){
 const size=BigInt(n),whole=size>>64n,remainder=size%2n**64n;
 return whole.toLocaleString('en-CA')+(remainder?' + '+remainder.toLocaleString('en-CA')+' addresses':'');
}
