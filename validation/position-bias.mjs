// The September 2026 run is immutable. See judge-validation.md for the original design.
import { design, runPair, byOrder, checked, fields } from './position-design.mjs';
import assert from 'node:assert/strict';

const flags=process.argv.slice(2);
assert(flags.every(f=>['--plan','--repeat'].includes(f)), 'Use --plan for a free preview, --repeat for a second round');
const {blocks,controls}=design(flags.includes('--repeat')?2:1);
const count=blocks.length*blocks[0].length*2+controls.length;

if(flags.includes('--plan')){
  console.log(JSON.stringify({plannedRequests:count,requestsSent:0,controls:controls.map(x=>x.id),
    schedule:blocks.flat().map(({better,worse,round,order})=>[better.id,worse.id,round,...order])},null,2));
  process.exit(0);
}

const { pairwise, pool, saveResult, SCORED_DIMENSIONS, mean, r2, MODEL } = await import('./_shared.mjs');
assert.deepEqual([...SCORED_DIMENSIONS,'overall'],fields);
const pairResults=[];
console.log('Protocol: balanced first request. Planned requests:',count,'model:',MODEL);
for(const block of blocks){
  const results=await pool(block,3,p=>runPair(p,pairwise));
  pairResults.push(...results);
}

const controlResults = await pool(controls, 3, async (same) => {
  const res = checked(await pairwise(same.text, same.text));
  const nonTie = Object.entries(res).filter(([, v]) => v !== "tie");
  console.log(`  control ${same.id}: ${nonTie.length === 0 ? "all tie" : nonTie.map(([k, v]) => `${k}=${v}`).join(" ")}`);
  return { id: same.id, raw: res, non_tie_count: nonTie.length, prefers: nonTie.length ? mean(nonTie.map(([, v]) => (v === "A" ? -1 : 1))) : 0 };
});

// Summaries.
const summary = {};
for (const d of [...SCORED_DIMENSIONS, "overall"]) {
  const xs = pairResults.map((p) => p.dims[d]);
  summary[d] = {
    consistent_rate: r2(xs.filter((x) => x.consistent).length / xs.length),
    flipped: xs.filter((x) => x.flipped).length,
    correct_both_rate: r2(xs.filter((x) => x.correct_both).length / xs.length),
  };
}
// Slot preference: across all non-tie picks, how often did the judge pick slot A vs slot B?
let slotA = 0, slotB = 0;
for (const p of pairResults) {
  for (const side of ["fwd", "rev"]) {
    for (const d of [...SCORED_DIMENSIONS, "overall"]) {
      const v = p.raw[side][d];
      if (v === "A") slotA++;
      else if (v === "B") slotB++;
    }
  }
}
const controlNonTie = controlResults.reduce((a, c) => a + c.non_tie_count, 0);

console.log("\nsummary:");
for (const d of [...SCORED_DIMENSIONS, "overall"]) console.log(`  ${d.padEnd(10)}`, summary[d]);
console.log(`slot picks across all judgements: A=${slotA} B=${slotB}`);
console.log(`identical-text controls: ${controlNonTie} non-tie judgements out of ${controls.length * 6}`);

saveResult("position-bias-balanced-"+Date.now()+".json", {
  protocol:"balanced-first-v1",unique_pairs:blocks[0].length,rounds:blocks.length,by_request_order:byOrder(pairResults),
  model: MODEL,
  at: new Date().toISOString(),
  pairs: pairResults.length,
  summary,
  slot_picks: { A: slotA, B: slotB },
  controls: { count: controls.length, non_tie_judgements: controlNonTie, items: controlResults },
  items: pairResults,
});
