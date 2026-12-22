import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {align,familySummary} from '../web/distribution.mjs';

const json=file=>JSON.parse(readFileSync(new URL('../web/data/'+file+'.json',import.meta.url),'utf8'));
const a={total:200,regions:{Ontario:150,Alberta:50}};
const b={total:1000,regions:{Ontario:100,Quebec:200,'Outside Canada':700}};

test('one common scale for counts, one complete denominator per network for shares',()=>{
  const shares=align(a,b,'regions');
  assert.equal(shares.limit,100);
  assert.equal(shares.largestGap.key,'Ontario');
  assert.deepEqual(shares.largestGap.values,[75,10]);
  assert.equal(shares.largestGap.gap,65);
  const counts=align(a,b,'regions',true);
  assert.equal(counts.limit,1000);
  assert.deepEqual(counts.largestGap.values,[0,200]);
  assert.equal(counts.largestGap.gap,-200);
  assert.equal(counts.rows.at(-1).key,'Outside Canada');
  assert.equal(align(b,a,'regions',true).largestGap.gap,200);
});
test('a pooled city label on either side cannot imply a zero or a lead',()=>{
  const one={total:200,cities:{A:90,B:70,'Other city labels':40}};
  const two={total:900,cities:{A:200,C:700}};
  const {rows,largestGap}=align(one,two,'cities');
  const c=rows.find(r=>r.key==='C');
  assert.equal(c.gap,null);
  assert.deepEqual(c.counts,[null,700]);
  assert.deepEqual(rows.find(r=>r.key==='B').counts,[70,0]);
  assert.equal(largestGap.key,'B');
});
test('decades stay chronological and missing labels do not win a comparison',()=>{
  const result=align({total:100,decades:{'2000s':80,'1990s':20}},{total:100,decades:{Unlabelled:100}},'decades');
  assert.deepEqual(result.rows.map(r=>r.key),['1990s','2000s','Unlabelled']);
  assert.equal(result.largestGap.key,'2000s');
});
test('the current paired distributions sum to each of the two published totals',()=>{
  const meta=json('footprint');
  const [first,second]=[852,577].map(id=>json('footprint-'+(id%meta.shards))[id]);
  for(const group of ['regions','countries','cities','decades']){
    const {rows}=align(first,second,group);
    for(const [i,src] of [first,second].entries()){
      assert.equal(rows.reduce((n,row)=>n+(row.counts[i]??0),0),src.total);
      assert.ok(Math.abs(rows.reduce((n,row)=>n+(row.values[i]??0),0)-100)<1e-9);
    }
  }
});
test('a dual-stack ASN counts once and the national totals agree with the archive',()=>{
  const rows=json('networks'), archive=json('history').rows.at(-1);
  const result=familySummary(rows);
  assert.equal(result.registered,archive.registered);
  assert.equal(result.announced,archive.announced);
  assert.equal(result.both+result.only4+result.only6,archive.announced);
  assert.ok(result.both>0);
});
