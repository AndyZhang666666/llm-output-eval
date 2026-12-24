// Static build smoke test. Only public replay data and a synthetic repeated line.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {importTemplate}=require('./.core-test/import-report.js');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.TEST_URL||'http://127.0.0.1:57247/llm-output-eval/';
const dir=process.env.EVIDENCE_DIR||'output/playwright/review-decisions';
await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];
async function start(width,hash=''){
  const mobile=width<600;
  const p=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'reduce':'no-preference',locale:'zh-CN'});
  p.on('pageerror',e=>{console.error(e.stack?.slice(0,400));errors.push(e.message);});
  p.setDefaultTimeout(5000);
  await p.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await p.goto(url+'?sample=e06&dimension=structure&viewpoint=unsupported'+hash,{waitUntil:'networkidle',timeout:45000});
  await p.locator('.scope-trial button').waitFor({timeout:12000});
  return p;
}
async function shot(p,name){
  const w=p.viewportSize().width;
  await p.screenshot({path:dir+'/'+name+w+'.jpg',quality:88});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
}
async function readDownload(p,action){
  const [d]=await Promise.all([p.waitForEvent('download'),action()]);
  return fs.readFile(await d.path(),'utf8');
}
async function exported(p,type){
  await p.locator('.report-export').click();
  return readDownload(p,()=>p.getByRole('menuitem',{name:type}).click());
}
async function enter(p,obj){
  await p.locator('.choose-material').click();
  await p.getByText('导入结果',{exact:true}).click();
  await p.getByLabel('粘贴复核 JSON').fill(JSON.stringify(obj));
  await p.getByText('检查并导入',{exact:true}).click();
  await p.getByRole('dialog').waitFor({state:'hidden'});
}
async function check(width){
  const p=await start(width);
  await shot(p,'start');
  await p.locator('.diary-link').click();
  await p.getByText('对材料类型的判断变了',{exact:true}).click();
  await p.locator('.diary-runs button').first().click();
  assert.equal(await p.locator('.diary mark').count(),2);
  await p.locator('.diary-runs button').nth(1).click();
  assert.equal(await p.locator('.diary mark').count(),0);
  await p.getByText('先请人确认用途',{exact:true}).click();
  await p.locator('.diary').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
  await shot(p,'diary');
  const note=await readDownload(p,()=>p.locator('.diary-export').click());
  assert.match(note,/日记/);assert.match(note,/先请人确认用途/);
  await p.locator('.quote-list button').first().click();
  if(width<768){
    await p.locator('.quote-return').waitFor();
    await shot(p,'picked');
    await p.locator('.quote-return').click();
  }
  const purpose=p.getByLabel('模型记录的材料用途');
  await purpose.selectOption('opening');
  await p.locator('.scope-trial button').click();
  await p.locator('.review-applicability summary').click();
  await p.getByLabel('原判断适用性',{exact:true}).selectOption('not_applicable');
  await p.getByLabel('原判断适用性原因').fill('只交开场');
  await p.getByText('保存适用性说明',{exact:true}).click();
  const initial=await exported(p,/Markdown/);
  assert.match(initial,/适用维度参考均分 3.00/);
  await purpose.selectOption('complete');
  await p.locator('.review-applicability').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await shot(p,'switch');
  const switched=await exported(p,/Markdown/);
  assert.match(switched,/待重新确认/);assert.doesNotMatch(switched,/适用维度参考均分 3.00/);
  assert.match(switched,/原始五维均分：2.80/);
  const json=JSON.parse(await exported(p,/JSON/));
  assert.deepEqual(json.reviewContext.judgments,[]);
  assert.equal(json.reviews[0].state,'unreviewed');
  await p.reload({waitUntil:'networkidle'});
  await purpose.selectOption('opening');
  assert.equal((await p.locator('.review-progress').innerText()).includes('1/5'),true);
  assert.match(await exported(p,/Markdown/),/适用维度参考均分 3.00/);
  const input=importTemplate();
  input.sourceText='“我不走了。”小岚在家里说。\n火车开了，她向窗外喊：“我不走了。”';
  const d=input.originalResult.dimensions.find(d=>d.id==='structure');
  d.comment='末段台词与情境矛盾。';d.evidence=['我不走了。','小岚','未曾出现的台词'];
  await enter(p,input);
  assert.equal(await p.locator('[data-source-match]').count(),0);
  await p.locator('.citation-picker>button').nth(1).click();
  await p.locator('.citation-picker').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await shot(p,'duplicate');
  assert.match(await p.locator('.source-document').innerHTML(),/她向窗外喊：“<mark/);
  await p.getByLabel('修改建议或复核备注').fill('已核对末段');
  const record=JSON.parse(await exported(p,/JSON/));
  assert.equal(record.reviews[0].anchors[0],input.sourceText.lastIndexOf('我不走了。'));
  const q=await start(width,'#diary-judge');
  await q.locator('.diary[open]').waitFor();
  await enter(q,record);
  assert.match(await q.locator('.source-document').innerHTML(),/她向窗外喊：“<mark/);
  assert.match(await exported(q,/Markdown/),/第 2 段/);
  await p.close();await q.close();console.log('PASS',width);
}
try{
 for(const width of [390,1440,768])await check(width);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
