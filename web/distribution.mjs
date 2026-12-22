// The city extracts retain only leading labels. A pooled city cannot be
// compared with a named city on the other side as if that city had zero.
const pooled = new Set(['Unlabelled','Other city labels','Canada, region unknown','Outside Canada']);
function value(counts,group,key){
  if(Object.hasOwn(counts[group],key)) return counts[group][key];
  if(group==='cities'&&!pooled.has(key)&&counts.cities['Other city labels'])return null;
  return 0;
}

export function align(a,b,group,countMode=false){
  const keys=new Set([...Object.keys(a[group]),...Object.keys(b[group])]);
  const rows=Array.from(keys,key=>{
    const counts=[value(a,group,key),value(b,group,key)];
    const values=counts.map((n,i)=>n==null?null:countMode?n:100*n/(i?b:a).total);
    const gap=values.includes(null)?null:values[0]-values[1];
    return {key,counts,values,gap,pooled:pooled.has(key),largest:Math.max(...values)};
  });
  rows.sort((x,y)=>Number(x.pooled)-Number(y.pooled)||
    (group==='decades'?0:y.largest-x.largest)||x.key.localeCompare(y.key));
  const largestGap=rows.filter(r=>!r.pooled&&r.gap!==null)
    .sort((x,y)=>Math.abs(y.gap)-Math.abs(x.gap))[0];
  return {rows,largestGap,limit:countMode?Math.max(a.total,b.total):100};
}

export function familySummary(rows){
  let both=0,only4=0,only6=0;
  for (const row of rows){
    const a=Object.keys(row[3]).length>0, b=Object.keys(row[4]).length>0;
    if(a&&b)both++;
    else if(a)only4++;
    else if(b)only6++;
  }
  return {both,only4,only6,announced:both+only4+only6,registered:rows.length};
}
