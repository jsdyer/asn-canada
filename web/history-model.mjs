// Dates are source dates, never build times. Do not interpolate either series.
const validDay=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const count=n=>Number.isSafeInteger(n) && n>0;

export function checkHistory(file,source) {
  const ris=source==='ris';
  if (!['ris','ix'].includes(source) || file.schema!==1 ||
      !Array.isArray(file.rows) || !file.rows.length ||
      file.count!==file.rows.length || file.latest!==file.rows.at(-1).date ||
      !validDay(file.retrieved) || (ris && (file.min_peers!==10 || file.retrieved!==file.rows.at(-1).retrieved))) throw Error('Unknown series');
  let previous;
  for (const row of file.rows) {
    if (Object.keys(row).length!==(ris?5:4) || !validDay(row.date) || (previous && row.date<=previous.date))
      throw Error('Dates must be unique and ordered');
    if (ris) {
      if (!count(row.announced) || !count(row.registered) || row.announced>row.registered ||
          !validDay(row.registry) || !validDay(row.retrieved) || row.registry>row.retrieved ||
          row.date>row.retrieved || previous && (row.registry<previous.registry || row.retrieved<previous.retrieved))
        throw Error('Inconsistent RIS capture');
    } else if (row.date>file.retrieved || !count(row.memberships) || !count(row.distinct_asns) ||
               !count(row.exchanges) || row.distinct_asns>row.memberships ||
               row.memberships>row.distinct_asns*row.exchanges) throw Error('Inconsistent exchange capture');
    previous=row;
  }
  return file.rows;
}

export function mergeDates(ris,ix) {
  const dates=new Map(ix.map(row=>[row.date,row]));
  return ris.filter(row=>dates.has(row.date)).map(row=>({...row,...dates.get(row.date)}));
}

export function stale(date,today) {
  return Date.parse(today)-Date.parse(date)>14*86400000;
}

export function exportRows(rows) {
  const fields=['date','registry','retrieved','registered','announced','memberships','exchanges','distinct_asns'];
  return rows.map(row=>fields.map(key=>row[key]??''));
}
