import test from 'node:test';
import assert from 'node:assert/strict';
import {checkHistory,mergeDates,exportRows,stale} from '../web/history-model.mjs';

const dates=['2026-11-19','2026-12-01','2026-12-15'];
const meta={schema:1,retrieved:dates[2],count:3,latest:dates[2]};
const ris={...meta,min_peers:10,rows:dates.map(date=>({date,registry:date,retrieved:date,announced:3,registered:5}))};
const ix={...meta,rows:['2026-11-18',...dates.slice(1)].map(date=>({date,exchanges:2,memberships:9,distinct_asns:6}))};

test('Exact observation dates only, with distinct units and blank unselected measures',()=>{
  const shared=mergeDates(checkHistory(ris,'ris'),checkHistory(ix,'ix'));
  assert.deepEqual(shared.map(r=>r.date),dates.slice(1));
  assert.deepEqual(exportRows(shared)[0],[dates[1],dates[1],dates[1],5,3,9,2,6]);
  assert.equal(exportRows(ix.rows)[0][4],'');
  assert.equal(exportRows(ris.rows)[0][5],'');
  assert.deepEqual(mergeDates([],ix.rows),[]);
});

test('Reject mismatched metadata, impossible totals and date drift',()=>{
  for(const [file,key,invalid] of [
    [ris,'ris',[{announced:0},{announced:6},{date:'2026-11-31'},{registry:'2026-12-17'}]],
    [ix,'ix',[{announced:123},{memberships:13},{distinct_asns:10},{date:dates[1]},{memberships:0}]]
  ]) {
    for(const changes of invalid) assert.throws(()=>checkHistory(
      {...file,rows:[{...file.rows[0],...changes},...file.rows.slice(1)]},key));
    for(const changes of [{schema:2},{count:0},{latest:'2026-11-01'},{retrieved:'2026-11-01'}])
      assert.throws(()=>checkHistory({...file,...changes},key));
  }
  assert.throws(()=>checkHistory({...ris,min_peers:1},'ris'));
  assert.equal(stale(dates[1],dates[2]),false);
  assert.equal(stale(dates[0],dates[2]),true);
});
