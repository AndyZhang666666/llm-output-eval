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

test('a new brief suspends exclusions, drafts and opinions until explicitly decided',async()=>{
 const {switchPurpose,pendingDimensions,applicabilityDraft}=require('./.core-test/review-context.js');
 const {switchReviewPurpose}=require('./.core-test/review.js');
 const key='demo',updatedAt='2026-12-23T12:00:00Z';
 const opening={purpose:'opening',judgments:[{dimension:'structure',applicability:'not_applicable',reason:'只交开场'}],updatedAt};
 const complete=switchPurpose(opening,'complete');
 const reviews=switchReviewPurpose([{key,dimension:'structure',state:'unsupported',note:'旧判断',humanScore:4,updatedAt}],key,'opening','complete');
 const raw={...importTemplate(),reviewContext:complete,reviews};
 const record=await importedRecord(JSON.stringify(raw));
 assert.equal(record.reviews[0].state,'unreviewed');
 assert.deepEqual(pendingDimensions(record.reviewContext),['structure']);
 assert.deepEqual(record.reviewContext.judgments,[]);
 assert.notEqual(applicabilityDraft(key,'structure',opening),applicabilityDraft(key,'structure',complete));
 const md=reportMarkdown(record.key,record.sourceText,record.originalResult,record.reviews,'合成测试',[],record.reviewContext);
 assert.match(md,/待重新确认/);assert.match(md,/其他用途记录/);
 assert.doesNotMatch(md,/适用维度参考均分/);
 const restored=switchPurpose(record.reviewContext,'opening');
 assert.deepEqual(restored.judgments,opening.judgments);
 const previous=switchReviewPurpose(record.reviews,record.key,'complete','opening');
 assert.equal(previous[0].state,'unsupported');assert.equal(previous[0].humanScore,4);
 assert.match(reportMarkdown(record.key,record.sourceText,record.originalResult,previous,'合成测试',[],restored),/适用维度参考均分/);
 assert.throws(()=>parseReviewImport(JSON.stringify({...raw,reviewContext:{...complete,previous:[complete]}})),/用途重复/);
});

test('a transfer confirms one decision only, preserves provenance and never copies a human score',async()=>{
 const {switchReviewPurpose,confirmPrevious,briefSummary}=require('./.core-test/review.js');
 const {switchPurpose}=require('./.core-test/review-context.js');
 const key='e06', updatedAt='2026-12-27T08:00:00Z';
 const before=[{key,dimension:'structure',state:'unsupported',note:'核实截断',humanScore:3,cause:'evidence',updatedAt}];
 const switched=switchReviewPurpose(before,key,'complete','opening');
 const reviewContext=switchPurpose({purpose:'complete',judgments:[],updatedAt},'opening');
 assert.deepEqual(briefSummary(switched,reviewContext),{purpose:'opening',reviewed:0,earlier:1,pending:['structure']});
 const carried=confirmPrevious(switched[0],'complete');
 assert.equal(carried.humanScore,undefined); assert.equal(carried.previous[0].humanScore,3);
 assert.throws(()=>confirmPrevious(carried,'complete'));
 assert.throws(()=>confirmPrevious({...switched[0],note:'new'},'complete'));
 const payload={...importTemplate(),reviewContext,reviews:[carried]};
 const r=await importedRecord(JSON.stringify(payload));
 assert.equal(r.reviews[0].carriedFrom,'complete');assert.equal(r.reviews[0].cause,'evidence');
 const md=reportMarkdown(r.key,r.sourceText,r.originalResult,r.reviews,'测试',[],r.reviewContext);
 assert.match(md,/此前意见 1 条（不计入） · 待核对 0 项/);
 assert.match(md,/逐条确认沿用自 完整短篇/);assert.match(md,/改进建议 · 补充/);
 assert.deepEqual(payload.originalResult,r.originalResult);
 assert.throws(()=>parseReviewImport(JSON.stringify({...payload,reviews:[{...carried,cause:'bad'}]})));
 assert.throws(()=>parseReviewImport(JSON.stringify({...payload,reviews:[{...carried,state:'supported'}]})));
});

test('compare actual disputes only for two comparable records, with context and pending separated',()=>{
 const {compareReviews,decisionChange}=require('./.core-test/regression.js');
 const a={key:'A',sourceText:'same',conditions:{rubricId:'v1'},reviewContext:{purpose:'opening'}},b={...a,key:'B'};
 const rows=Object.entries({persona:['supported','unsupported'],structure:['unsupported','supported'],dialogue:['unsupported','unsupported'],pacing:['unsupported','needs_context']}).flatMap(([dimension,pair])=>pair.map((state,i)=>({key:i?'B':'A',dimension,state})));
 assert.deepEqual(compareReviews([a],[b],rows).counts,{resolved:1,introduced:1,persists:1,context:1,missing:1,stable:0});
 assert.equal(decisionChange('unsupported','unreviewed'),'missing');
 assert.equal(decisionChange('needs_context','supported'),'context');
 assert.equal(decisionChange('supported','supported'),'stable');
 for(const [override,reason] of [[{key:'A'},'duplicate'],[{sourceText:'other'},'text'],[{reviewContext:{purpose:'complete'}},'purpose'],[{reviewContext:undefined},'purpose'],[{conditions:undefined},'rubric'],[{conditions:{rubricId:'v2'}},'rubric']]){
   assert.equal(compareReviews([a],[{...b,...override}],rows).reason,reason);
 }
 assert.equal(compareReviews([a,a],[b],rows).reason,'runs');
});
