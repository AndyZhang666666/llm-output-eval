// Mechanical projection of committed public validation artifacts. No model calls.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const gold = readFileSync('validation/goldset.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const report = JSON.parse(readFileSync('validation/results/consistency.json', 'utf8'));
const ids = ['e06', 'g07', 'g02', 'g04', 'g06', 'g01'];
const labels = ['病历悬念 · 截断稿', '病历悬念 · 句子补全稿', '对白太像说明书', '转折缺少铺垫', '动作很多，剧情没前进', '押金争执 · 完整闭环'];
const items = ids.map((id, index) => {
  const sample = gold.find(x => x.id === id);
  const item = report.items.find(x => x.id === id);
  assert.ok(sample && item && item.runs.length === 3);
  const runs = item.runs.map(r => ({ ...r, meta: { ...r.meta, sample: true } }));
  for (const r of runs) assert.equal(r.overall, Math.round(r.dimensions.reduce((s, d) => s + d.score, 0) / 5 * 100) / 100);
  return { id, label: labels[index], text: sample.text, note: id === 'e06' ? '由 g07 句子补全稿构造的句中截断版本（e06）。与 g07 对照，检查结构维度及其余维度的历史评分差异。' : sample.note, human: sample.human, runs };
});
assert.ok(items[1].text.startsWith(items[0].text));
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/replay.json', JSON.stringify({
  source: 'validation/results/consistency.json', goldSource: 'validation/goldset.jsonl',
  model: report.model, recordedAt: report.at, items,
}, null, 2) + '\n');
console.log('PASS: 6 historical samples / 18 recorded runs; no invented scores or new API calls');

// One teaching case, not pooled with the six workbench examples.
const diary=gold.find(x=>x.id==='g18');
const runs=report.items.find(x=>x.id==='g18').runs.map(r=>{
  const d=r.dimensions.find(x=>x.id==='coherence');
  assert.ok(d.evidence.every(q=>diary.text.includes(q)));
  return {at:r.meta.at,model:r.meta.model,score:d.score,comment:d.comment,evidence:d.evidence,
    scores:r.dimensions.map(x=>x.score)};
});
assert.deepEqual(runs.map(r=>r.score),[4,1,4]);
assert.ok(runs.every(r=>r.model===runs[0].model));
writeFileSync('src/data/g18.json',JSON.stringify({text:diary.text,runs},null,2)+'\n');
