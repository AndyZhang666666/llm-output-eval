import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{importedRecord,parseReviewImport,importTemplate,reportMarkdown}=require('./.core-test/import-report.js');

test('ambiguous dialogue is unresolved until an occurrence is chosen and checked on reimport',async()=>{
 const {indexSource}=require('./.core-test/evidence.js');
 const raw=importTemplate();
 raw.sourceText='“我不走了。”小岚在家里说。\n火车开了，她向窗外喊：“我不走了。”';
 raw.originalResult.dimensions[0].evidence=['我不走了。','小岚','从未说过的话'];
 const quote=indexSource(raw.sourceText)('我不走了。');
 assert.equal(quote.count,2);
 assert.equal(quote.resolve(),null);
 const review={key:'abc',dimension:'persona',anchors:{0:quote.at(1).start},state:'unsupported',note:'结尾',updatedAt:'2026-12-24T11:00:00Z'};
 const r=await importedRecord(JSON.stringify({...raw,reviews:[review]}));
 const md=reportMarkdown(r.key,r.sourceText,r.originalResult,r.reviews,'测试');
 assert.match(md,/人工定位第 2 \/ 2 处 · 第 2 段/);
 assert.match(md,/引文太短/);assert.match(md,/未定位/);
 assert.equal(quote.resolve(r.reviews[0].anchors[0]).index,1);
 for(const anchors of [{0:3},{1:0},{5:0},{wrong:1},{0:-1}]){
   assert.throws(()=>parseReviewImport(JSON.stringify({...raw,reviews:[{...review,anchors}]})),/定位/);
 }
});
