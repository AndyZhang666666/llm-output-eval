import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { design, checked, fields, runPair, byOrder } from './position-design.mjs';

const {blocks,controls}=design(2);
const data=n=>JSON.parse(readFileSync(new URL('./results/'+n+'.json',import.meta.url),'utf8'));
const response=answer=>Object.fromEntries(fields.map(k=>[k,answer]));

test('the same ten pairs, first requests balanced, both orders for each pair',()=>{
  const prev=data('position-bias');
  assert.deepEqual(blocks[0].map(p=>[p.better.id,p.worse.id]),prev.items.map(r=>[r.better,r.worse]));
  assert.equal(controls.length,4);
  for(const b of blocks)assert.equal(b.filter(p=>p.order[0]==='fwd').length,5);
  blocks[0].forEach((a,i)=>assert.deepEqual(a.order,[...blocks[1][i].order].reverse()));
});
test('the human-preferred item follows its text, even when B is sent first',async()=>{
  for(const pair of blocks.flat()){
    const order=[];
    const r=await runPair(pair,async(a,b)=>{
      assert.notEqual(a,b);
      order.push(a===pair.better.text?'fwd':'rev');
      return response(a===pair.better.text?'A':'B')
    });
    assert.deepEqual(r.order,order);assert(r.dims.overall.correct_both);assert(!r.dims.coherence.flipped);
  }
});
test('a synthetic second-request tie is counted separately from a slot effect',async()=>{
  const items=await Promise.all(blocks.flat().map(pair=>{
    let called=false;
    return runPair(pair,async()=>{if(called)return response('tie');called=true;return response('A')});
  }));
  const [a,b]=byOrder(items);
  assert.equal(a.only_second_tied,10);assert.equal(b.only_second_tied,10);
  assert.equal(a.rev_ties,10);assert.equal(a.fwd_ties,0);
  assert.equal(b.rev_ties,0);assert.equal(b.fwd_ties,10);
});
test('missing fields cannot masquerade as ties',()=>{
  assert.throws(()=>checked({...response('B'),overall:null}),/overall/);
  assert.throws(()=>checked({}),/persona/);
});
test('G18 second run is all ones, 4/1/4 belongs to coherence only',()=>{
  const item=data('consistency').items.find(x=>x.id==='g18');
  assert.deepEqual(item.runs[1].dimensions.map(d=>d.score),[1,1,1,1,1]);
  assert.deepEqual(item.dims.coherence.runs,[4,1,4]);assert.deepEqual(item.runs.map(r=>r.overall),[2,1,2]);
});

test('recompute the September numbers from raw ballots, not the summary or A/B labels',async()=>{
  const original=data('position-bias');
  const rows=[];
  for(const [index,rawPair] of original.items.entries()){
    // The historic schedule always sent the human-preferred text first in its first call.
    const pair={...blocks[0][index],order:['fwd','rev'],round:1};
    const row=await runPair(pair,async(text)=>rawPair.raw[text===pair.better.text?'fwd':'rev']);
    assert.deepEqual(row.dims,rawPair.dims);
    rows.push(row);
  }
  assert.equal(rows.length,10);
  assert.equal(rows.filter(r=>r.dims.overall.flipped).length,0);
  assert.equal(rows.filter(r=>r.dims.overall.correct_both).length,6);
  assert.deepEqual(rows.filter(r=>fields.every(k=>r.dims[k].forward==='better'&&r.dims[k].reversed==='tie'))
    .map(r=>r.better+'/'+r.worse),['g05/g04','g19/g08','g21/g02','g22/g06']);
  const slots=rows.flatMap(r=>[...Object.values(r.raw.fwd),...Object.values(r.raw.rev)]);
  assert.deepEqual(['A','B','tie'].map(s=>slots.filter(v=>v===s).length),[60,36,24]);
  assert.equal(original.controls.items.length,4);
  assert(original.controls.items.every(c=>fields.every(k=>c.raw[k]==='tie')));
});
