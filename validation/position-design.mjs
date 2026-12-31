// No network, .env or API SDK here. Both the offline plan and the runner use this schedule.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

export const fields = ['persona','coherence','pacing','dialogue','structure','overall'];
const average = g => fields.slice(0,-1).reduce((sum,k)=>sum+g.human[k],0)/5;

export function design(rounds=1) {
  assert(rounds===1 || rounds===2);
  const sorted=readFileSync(new URL('./goldset.jsonl',import.meta.url),'utf8')
    .trim().split('\n').map(JSON.parse).filter(g=>!g.edge_case)
    .sort((a,b)=>average(b)-average(a));
  const pairs=[];
  for (let i=0; i<Math.min(12,Math.floor(sorted.length/2)); i++) {
    const better=sorted[i], worse=sorted[sorted.length-1-i];
    const gap=average(better)-average(worse);
    if (gap>=1.5) pairs.push({better,worse,human_gap:Number(gap.toFixed(2))});
  }
  assert(pairs.length);
  // Alternate within a round, then swap the first request for every pair in round two.
  const blocks=Array.from({length:rounds},(_,r)=>pairs.map((pair,i)=>({
    ...pair,round:r+1,order:(i+r)%2===0?['fwd','rev']:['rev','fwd']
  })));
  return {blocks,controls:sorted.slice(0,4)};
}
export function checked(reply) {
  for(const k of fields) assert(['A','B','tie'].includes(reply?.[k]),'Invalid comparison field: '+k);
  return Object.fromEntries(fields.map(k=>[k,reply[k]]));
}
export async function runPair({better,worse,order,round,human_gap},ask) {
  const raw={};
  for (const side of order) {
    const [a,b]=side==='fwd'?[better,worse]:[worse,better];
    raw[side]=checked(await ask(a.text,b.text));
  }
  const dims={};
  for(const field of fields){
    const outcome=(pick,good)=>pick==='tie'?'tie':pick===good?'better':'worse';
    const forward=outcome(raw.fwd[field],'A'), reversed=outcome(raw.rev[field],'B');
    dims[field]={forward,reversed,consistent:forward===reversed,
      flipped:forward!=='tie' && reversed!=='tie' && forward!==reversed,
      correct_both:forward==='better'&&reversed==='better'};
  }
  return {better:better.id,worse:worse.id,human_gap,round,order,dims,raw};
}
export function byOrder(rows) {
  // Count overall comparisons per pair. The five ratings in a single response are correlated.
  return ['fwd','rev'].map(first=>{
    const set=rows.filter(r=>r.order[0]===first);
    return {first,pair_rounds:set.length,
      fwd_ties:set.filter(r=>r.dims.overall.forward==='tie').length,
      rev_ties:set.filter(r=>r.dims.overall.reversed==='tie').length,
      only_second_tied:set.filter(r=>r.raw[r.order[0]].overall!=='tie'&&r.raw[r.order[1]].overall==='tie').length};
  });
}
