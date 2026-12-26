"use client";
import { commentGloss } from "@/lib/comment-gloss";
import { useEffect, useMemo, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { SafetyCard } from "@/components/DimensionCard";
import { EvidenceReview } from "@/components/EvidenceReview";
import { ImportPanel } from "@/components/ImportPanel";
import { ExternalTaskPanel } from "@/components/ExternalTaskPanel";
import { LibraryPanel } from "@/components/LibraryPanel";
import {MaterialChooser, type MaterialSection} from "@/components/WorkbenchDialog";
import {DiaryJudge} from '@/components/DiaryJudge';
import {ReviewBrief,useEnglish} from "@/components/ReviewBrief";
import {ScopeExercise} from '@/components/ScopeExercise';
import {previewReview,unfinishedExplanation} from '@/lib/preview-review';
import {ReviewReportActions} from "@/components/ReviewReportActions";
import {pendingDimensions,PURPOSES} from "@/lib/review-context";
import {ReviewApplicability} from "@/components/ReviewApplicability";
import {useReviewContexts,mergeReviewContext} from "@/lib/context-store";
import {CalibrationSummary} from "@/components/CalibrationSummary";
import {ApplicableReference} from "@/components/ApplicableReference";
import { ReviewOverview } from "@/components/ReviewOverview";
import { ErrorBanner } from "@/components/ui";
import { evaluateText } from "@/lib/api";
import { collectBadCases } from "@/lib/badcases";
import { REPLAY_ITEMS, replayItem } from "@/lib/replay";
import { recordKey, REVIEW_STATES, downloadText, downloadJson, reviewReport } from "@/lib/review";
import { useReviews, storeReviews, currentReviews } from "@/lib/review-store";
import { prepareImportedHumanState, reportMarkdown, type ImportRecord } from "@/lib/import-report";
import { initializeLibrary,saveLibraryRecord,useLibrary } from '@/lib/library-store';
import { currentActions,storeActions,useActions } from '@/lib/action-store';
import { indexSource } from "@/lib/evidence";
import { CitationPicker } from "@/components/CitationPicker";
import { DIMENSIONS, SCORED_DIMENSIONS } from "@/lib/dimensions";
import { useSettings } from "@/lib/settings";
import type { EvaluationResult, ScoredDimensionId } from "@/lib/types";
import type { ComparisonConditions } from '@/lib/task-package';
import {MAX_NEW_SOURCE_CHARS,newSourceCapacityError} from "@/lib/source-capacity";
import {readTabDraft,writeTabDraft} from '@/lib/tab-drafts';
const EMPTY_SOURCE_DRAFT={text:'',active:false};
function subscribeURL(cb:()=>void){window.addEventListener('popstate',cb);return()=>window.removeEventListener('popstate',cb);}
export default function EvaluatePage(){const query=useSyncExternalStore(subscribeURL,()=>{const p=new URLSearchParams(location.search);p.delete('lang');p.delete('palette');return p.toString();},()=>"");return <EvaluateWorkspace key={query} initialQuery={query}/>;}
function EvaluateWorkspace({initialQuery}:{initialQuery:string}){
 const {settings,hasKey,loaded}=useSettings(),params=new URLSearchParams(initialQuery);
 const publicLinkInvalid=['v','sample','dimension'].some(k=>params.getAll(k).length>1)||
  (params.has('v')&&params.get('v')!=='1')||
  (params.has('sample')&&!REPLAY_ITEMS.some(i=>i.id===params.get('sample')))||
  (params.has('dimension')&&!SCORED_DIMENSIONS.includes(params.get('dimension') as ScoredDimensionId));
 const initialId=!publicLinkInvalid&&REPLAY_ITEMS.some(i=>i.id===params.get('sample'))?params.get('sample')!:'e06';
 const initialDim=!publicLinkInvalid&&SCORED_DIMENSIONS.includes(params.get('dimension') as ScoredDimensionId)?params.get('dimension') as ScoredDimensionId:'structure';
 const [sampleId,sampleSet]=useState(initialId),[runIndex,runSet]=useState(0),[text,textSet]=useState(replayItem(initialId).text),[result,resultSet]=useState<EvaluationResult|null>(replayItem(initialId).runs[0]);
 const [origin,originSet]=useState<'history'|'external'|'own'|'run'>('history'),[externalKey,externalSet]=useState(''),[fileName,fileSet]=useState(''),[notice,noticeSet]=useState('');
 const [dimension,dimSet]=useState<ScoredDimensionId>(initialDim),[quote,quoteSet]=useState(replayItem(initialId).runs[0].dimensions.find(d=>d.id===initialDim)?.evidence[0]??'');
 const [busy,busySet]=useState(false),[error,errorSet]=useState<string|null>(null),[mobile,mobileSet]=useState('review');
 const [materialOpen,setMaterialOpen]=useState(false),[materialSection,setMaterialSection]=useState<MaterialSection>('history');
 const dimensionMotion=useRef(true);
 const pickerTrigger=useRef<HTMLButtonElement>(null);
 function changeMaterialDialog(open:boolean){
   setMaterialOpen(open);
   if(!open)requestAnimationFrame(()=>{pickerTrigger.current?.focus({preventScroll:true});});
 }
 const returnTarget=useRef<HTMLButtonElement|null>(null),reviewScroll=useRef({window:0,column:0}),[hasQuoteReturn,setHasQuoteReturn]=useState(false);
 const [conditions,conditionsSet]=useState<ComparisonConditions|undefined>(),library=useLibrary(),actions=useActions();
 const request=useRef<AbortController|null>(null),resultPanel=useRef<HTMLElement>(null),sourceDoc=useRef<HTMLElement>(null);
 const reviews=useReviews(),reviewContexts=useReviewContexts();
 const [importMeta,setImportMeta]=useState<Pick<ImportRecord,"transport">>({});
 const [unfinished,setUnfinished]=useState(''),[transientSource,setTransientSource]=useState(false);
 useEffect(()=>{if(!transientSource)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[transientSource]);
 function keepSourceInactive(){const prior=readTabDraft('unfinished-source',EMPTY_SOURCE_DRAFT);const saved=writeTabDraft('unfinished-source',{...prior.value,active:false});setTransientSource(!saved.saved);}
 function openMaterial(section:MaterialSection='history'){setMaterialSection(section);setMaterialOpen(true);}
 useEffect(()=>{const hash=()=>{if(location.hash==='#my-text')openMaterial('external');};hash();window.addEventListener('hashchange',hash);return()=>window.removeEventListener('hashchange',hash);},[]);
 function importRecord(record:ImportRecord,restored=false,focus=true){
  const human=prepareImportedHumanState(record,currentReviews(),currentActions(),reviewContexts.items[record.key]);
  mergeReviewContext(record.key,record.reviewContext);setImportMeta({transport:record.transport});
  let nextConditions=record.conditions,message=restored?'已恢复保存的材料；本机复核独立保留。':'已导入，原始评分与评语完整保留；外部声明未经认证。';
  try{const saved=saveLibraryRecord(record,record.name?.trim()||record.sourceText.slice(0,28).replace(/\s+/g,' ')||record.fileName);nextConditions=saved.records.find(r=>r.key===record.key)?.conditions;}catch(e){message=(e as Error).message;}
  storeReviews(human.reviews);storeActions(human.actions);if(!restored)keepSourceInactive();
  setMaterialOpen(false);setHasQuoteReturn(false);request.current?.abort();request.current=null;busySet(false);textSet(record.sourceText);resultSet(record.originalResult);externalSet(record.key);originSet('external');fileSet(record.fileName);errorSet(null);
  quoteSet(record.originalResult.dimensions.find(d=>d.id===dimension)?.evidence[0]??'');conditionsSet(nextConditions);noticeSet(message);mobileSet('review');if(focus)requestAnimationFrame(()=>{resultPanel.current?.focus({preventScroll:true});resultPanel.current?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
 }
 // Restoring browser storage is an external event. Dimension changes must not restart it.
 const restoreRecord=useEffectEvent((record:ImportRecord)=>importRecord(record,true,false));
 useEffect(()=>{
  let active=true;
  initializeLibrary().then(data=>{if(!active)return;const params=new URLSearchParams(initialQuery),draft=readTabDraft('unfinished-source',EMPTY_SOURCE_DRAFT);setUnfinished(draft.value.text);if(publicLinkInvalid){noticeSet('样本链接无效，已打开默认样例。');return;}if(!params.has('sample')&&!params.has('record')&&draft.value.active){textSet(draft.value.text);resultSet(null);quoteSet('');externalSet('');conditionsSet(undefined);originSet('own');mobileSet('source');setTransientSource(!draft.saved);noticeSet('已恢复未评原文；旧分数仍失效。'+draft.notice);return;}if(params.has('sample'))return;const requested=params.get('record'),record=data.records.find(r=>r.key===(requested||data.activeKey));if(record){try{restoreRecord(record);}catch(e){noticeSet((e as Error).message+'；当前材料未被替换。');}}else if(requested)noticeSet('此资料不在当前浏览器。可导入原JSON恢复，未把历史案例冒充所选资料。');});
  return()=>{active=false;request.current?.abort();};
 },[initialQuery,publicLinkInvalid]); // Explicit history links always win over the saved import.
 useEffect(()=>()=>request.current?.abort(),[settings.baseUrl,settings.model,settings.apiKey]);
 function showSample(id:string,index=0){document.dispatchEvent(new CustomEvent('demo-insight',{detail:null}));setHasQuoteReturn(false);keepSourceInactive();const item=replayItem(id),r=item.runs[index]??item.runs[0];sampleSet(item.id);runSet(index);textSet(item.text);resultSet(r);originSet('history');externalSet('');conditionsSet(undefined);quoteSet(r.dimensions.find(d=>d.id===dimension)?.evidence[0]??'');errorSet(null);noticeSet('历史记录原分不变；复核意见单独保存。');}
 function chooseDimension(id:ScoredDimensionId,animate=true){document.dispatchEvent(new CustomEvent('demo-insight',{detail:null}));dimensionMotion.current=animate;setHasQuoteReturn(false);dimSet(id);quoteSet(result?.dimensions.find(d=>d.id===id)?.evidence[0]??'');}
 async function run(){errorSet(null);if(newSourceCapacityError(text)){errorSet(newSourceCapacityError(text));return;}if(!hasKey){errorSet('尚未配置模型接口。你的材料已保留，可以导入已有结果继续复核，或前往设置后明确发起评测。');return;}const c=new AbortController();request.current=c;busySet(true);resultSet(null);try{const [r]=await evaluateText(text,1,settings,c.signal);if(request.current!==c)return;resultSet(r);originSet('run');externalSet('');quoteSet(r.dimensions.find(d=>d.id===dimension)?.evidence[0]??'');collectBadCases(r,'single');}catch(e){if(request.current===c)errorSet((e as Error).message);}finally{if(request.current===c){request.current=null;busySet(false);}}}
 const selected=result?.dimensions.find(d=>d.id===dimension);
 const matchSource=useMemo(()=>indexSource(text),[text]);
 const quotes=useMemo(()=>selected?.evidence.map(matchSource)??[],[selected,matchSource]);
 function locateQuote(value:string,button:HTMLButtonElement){
   const i=selected!.evidence.indexOf(value),match=quotes[i];
   const found=match.resolve(current?.anchors?.[i]);
   document.dispatchEvent(new CustomEvent('demo-insight',{detail:found?
     ['已找到原句。先看材料用途，再判断这条批评是否成立。','Passage located. Check the intended use before judging the comment.']:
     [match.status()+'。请核对原文。',match.count?'Multiple occurrences. Choose a passage or leave it open.':'Check this quotation manually.']}));
   quoteSet(value);
   if(!found)return;
   returnTarget.current=button;
   reviewScroll.current={window:window.scrollY,column:resultPanel.current?.scrollTop||0};
   if(innerWidth<768){mobileSet('source');setHasQuoteReturn(true);}
   requestAnimationFrame(()=>{
     const source=sourceDoc.current,mark=source?.querySelector('mark');
     if(!source||!mark)return;
     // Keep the return action outside the scrolling text pane.
     const rect=mark.getBoundingClientRect(),area=source.getBoundingClientRect();
     source.scrollTop+=rect.top-area.top-(source.clientHeight-Math.min(rect.height,source.clientHeight))/2;
     if(innerWidth<768)source.closest('section')?.scrollIntoView({block:'start',behavior:'instant'});
     else mark.scrollIntoView({block:'nearest',behavior:'instant'});
     source.focus({preventScroll:true});
   });
 }
 function returnToComment(){
   mobileSet('review');setHasQuoteReturn(false);
   requestAnimationFrame(()=>{
     if(resultPanel.current)resultPanel.current.scrollTop=reviewScroll.current.column;
     window.scrollTo({top:reviewScroll.current.window,behavior:'instant'});
     returnTarget.current?.focus({preventScroll:true});
   });
 }
 const sourceCapacityError=newSourceCapacityError(text);
 const key=result?(origin==='external'?externalKey:recordKey(origin==='history'?sampleId:'own',runIndex,text,result)):'';
 const sourceLabel=origin==='external'?(result?.meta.sample?'合成示例返回 · 未调用模型':'外部导入，未经认证'):origin==='history'?'历史记录回放':origin==='run'?'本次模型运行':'用户原文，尚无有效评测';
 const mine=reviews.items.filter(r=>r.key===key),reviewed=mine.filter(r=>r.state!=='unreviewed').length,disputed=mine.filter(r=>r.state==='unsupported').length,context=mine.filter(r=>r.state==='needs_context').length;
 const quoteIndex=selected?.evidence.indexOf(quote)??-1;
 const current=mine.find(v=>v.dimension===dimension);
 const anchor=current?.anchors?.[quoteIndex],located=quotes[quoteIndex]?.resolve(anchor);
 function pickPassage(start?:number){
   if(start===anchor)return;
   const anchors={...current?.anchors};
   if(start===undefined)delete anchors[quoteIndex];else anchors[quoteIndex]=start;
   const prior=currentReviews().filter(r=>r.key!==key||r.dimension!==dimension);
   storeReviews([...prior,{...current,key,dimension,anchors,state:'unreviewed',cause:undefined,carriedFrom:undefined,note:current?.note??'',updatedAt:new Date().toISOString()}]);
   document.dispatchEvent(new CustomEvent('demo-insight',{detail:['位置已变更，请重新确认这条评语。','Passage changed. Recheck this judgment.']}));
   requestAnimationFrame(()=>{
     if(innerWidth>=768)sourceDoc.current?.querySelector('mark')?.scrollIntoView({block:'nearest',behavior:'instant'});
   });
 }
 const next=SCORED_DIMENSIONS.slice(SCORED_DIMENSIONS.indexOf(dimension)+1).concat(SCORED_DIMENSIONS.slice(0,SCORED_DIMENSIONS.indexOf(dimension)+1)).find(id=>!mine.some(r=>r.dimension===id&&r.state!=='unreviewed'));
 useEffect(()=>{const node=resultPanel.current;if(node&&key&&dimensionMotion.current&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=node.animate([{opacity:.7,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180});return()=>a.cancel();}},[key,dimension]);
 function editText(value:string){const saved=writeTabDraft('unfinished-source',{text:value,active:true});setUnfinished(value);setTransientSource(!saved.saved);mobileSet('source');textSet(value);resultSet(null);quoteSet('');externalSet('');conditionsSet(undefined);originSet('own');errorSet(null);noticeSet('原文已改变，旧评测已失效。'+saved.notice);}
 const pool=[
  ...REPLAY_ITEMS.flatMap(item=>item.runs.map((r,i)=>({key:recordKey(item.id,i,item.text,r),result:r,open:()=>showSample(item.id,i)}))),
  ...library.data.records.map(record=>({key:record.key,result:record.originalResult,open:()=>importRecord(record,true,false)}))
 ];
 const entries=[...new Map(pool.map(record=>[record.key,record])).values()].flatMap(record=>
  record.result.dimensions.map(d=>({record,d,state:reviews.items.find(v=>v.key===record.key&&v.dimension===d.id)?.state})));
 const sampleForAudit=entries.find(e=>e.d.score<=2 && e.d.evidence.length)??entries.find(e=>e.d.evidence.length);
 const groups=[
  {label:'人工同意',rows:entries.filter(e=>e.state==='supported')},
  {label:'评语存疑',rows:entries.filter(e=>e.state==='unsupported')},
  {label:'缺少引文',rows:entries.filter(e=>!e.d.evidence.length)}
 ];
 function inspect(entry:typeof entries[number]){
  entry.record.open();dimSet(entry.d.id);quoteSet(entry.d.evidence[0]||'');mobileSet('review');
  requestAnimationFrame(()=>resultPanel.current?.scrollIntoView({block:'start'}));
 }
 const [pendingReport,setPendingReport]=useState<{key:string;format:'md'|'json';draft:NonNullable<ReturnType<typeof unfinishedExplanation>>}|null>(null);
 function exportConfirmed(format:'md'|'json'){
   if(!result)return;
   setPendingReport(null);
   if(format==='md')downloadText(reportMarkdown(key,text,result,reviews.items,sourceLabel,actions.items,reviewContexts.items[key]),'eval-review.md');
   else downloadJson({reviewContext:reviewContexts.items[key],actions:actions.items.filter(a=>a.key===key),...reviewReport(key,text,result,reviews.items),source:sourceLabel,conditions,...(origin==='external'?importMeta:{})},'eval-review.json');
 }
 function requestReport(format:'md'|'json'){
   const draft=unfinishedExplanation(key,reviewContexts.items[key]);
   if(draft)setPendingReport({key,format,draft});else exportConfirmed(format);
 }
 function revisit(draft:NonNullable<ReturnType<typeof unfinishedExplanation>>){
   chooseDimension(draft.dimension,false);mobileSet('review');setPendingReport(null);
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     const target=document.querySelector<HTMLElement>(draft.kind==='reason'?'.review-applicability details':'.evidence-review .action-list');
     if(target instanceof HTMLDetailsElement)target.open=true;
     const field=target?.querySelector<HTMLElement>('textarea,input')??document.querySelector<HTMLElement>('.review-decisions input');
     field?.focus({preventScroll:true});field?.scrollIntoView({block:'center'});
   }));
 }
 const e06=origin==='history'&&sampleId==='e06'&&runIndex===0;
 const fragment=e06&&dimension==='structure';
 const en=useEnglish();
 const awaitingBrief=e06&&!reviewContexts.items[key];
 function checkPrior(id:ScoredDimensionId){
   chooseDimension(id,false);mobileSet('review');
   requestAnimationFrame(()=>document.getElementById('brief-history')?.scrollIntoView({block:'center'}));
 }
 const trial=fragment?previewReview(initialQuery):undefined;
 return <>
 <div className="eval-intro proof-intro"><div><h1>{fragment?'只写了开头，该按完整短篇扣分吗？':'把评分放回原文里。'}</h1></div><details className="runtime-badge"><summary>{origin==='history'?'历史记录回放':origin==='run'?'模型运行':'本机材料'}</summary><p>原始评测与人工意见分别保存。新模型调用需要在设置中配置并手动运行。 <Link href="/workspace/">进入人工审阅</Link></p></details></div>
 <section className="current-material" aria-label="当前材料">
  <div className="material-index" aria-hidden="true">文<br/>稿</div><div className="current-material-copy"><p>{origin==='history'?sampleId.toUpperCase():sourceLabel}</p><h2>{origin==='history'?replayItem(sampleId).label:library.data.records.find(r=>r.key===key)?.name||fileName||'未评原文'}</h2><span>{text.length} 字 · {PURPOSES[reviewContexts.items[key]?.purpose||'undeclared']}{result&&<> · 原始均分 <b>{result.overall.toFixed(2)} / 5</b></>}</span></div>
  <button ref={pickerTrigger} className="choose-material" disabled={busy} onClick={()=>setMaterialOpen(true)}>切换 / 带入材料 <span aria-hidden="true">↗</span></button>
 </section>
 <MaterialChooser open={materialOpen} onOpenChange={changeMaterialDialog} section={materialSection} onSectionChange={setMaterialSection}>{ {
  history:<> <details className="history-source"><summary>更换历史记录 <span>{origin==='history'?replayItem(sampleId).label:'浏览内置对照样本'}</span></summary>
 <div className="replay-selects history-toolbar"><label className="replay-picker">历史样本<select aria-label="选择历史样本" disabled={busy} value={sampleId} onChange={e=>showSample(e.target.value)}>{REPLAY_ITEMS.map(i=><option key={i.id} value={i.id}>{i.label}</option>)}</select></label><label className="replay-picker">历史运行<select aria-label="选择历史运行" disabled={busy} value={runIndex} onChange={e=>showSample(sampleId,Number(e.target.value))}>{replayItem(sampleId).runs.map((_,i)=><option key={i} value={i}>第{i+1}次记录</option>)}</select></label><button disabled={busy} onClick={()=>{showSample(sampleId,runIndex);setMaterialOpen(false);}}>载入所选历史记录</button><Link href={`/compare/?sample=${sampleId}&dimension=${dimension}`} title={origin==='history'?undefined:'历史示例不包含当前材料，不会比较当前导入结果。'}>{origin==='history'?'查看版本比较 →':'查看历史对照示例 →'}</Link></div>
 </details></>,
  library:<LibraryPanel disabled={busy} onOpen={r=>{try{importRecord(r,true);}catch(e){noticeSet((e as Error).message+'；当前材料未被替换。');}}}/>,
  import:<ImportPanel disabled={busy} onImport={r=>importRecord(r)}/>,
  external:<ExternalTaskPanel disabled={busy} seedText={text.length<=MAX_NEW_SOURCE_CHARS?text:undefined} onImport={r=>importRecord(r)}/>
 } }</MaterialChooser>
 {unfinished&&origin!=='own'&&<button className="unfinished-source" disabled={busy} onClick={()=>editText(unfinished)}>恢复未评原文（使当前评测失效）</button>}
 <div className="eval-summary"><span><b>{sourceLabel}</b>{result&&<> · 原始均分 {result.overall.toFixed(2)}/5</>}</span><a className="diary-link" href="#diary-judge" onClick={()=>{document.getElementById('diary-judge')?.setAttribute('open','')}}>裁判复盘　4 → 1 → 4 ↓</a><span className="review-progress"><progress value={reviewed} max={5} aria-label="五维复核进度"/>已复核 {reviewed}/5 · 存疑 {disputed} · 待补上下文 {context}</span></div>
 {origin==='external'&&result&&<div className="material-context">{library.data.records.some(r=>r.key===key)?<Link href={'/compare/?record='+encodeURIComponent(key)}>用这份材料做版本对照 →</Link>:<span>此材料尚未入库，前往对照前请先导出JSON。</span>}{!library.data.records.some(r=>r.key===key)&&<button onClick={()=>{try{saveLibraryRecord({key,sourceText:text,originalResult:result,reviews:mine,fileName,conditions},text.slice(0,28));}catch(e){noticeSet((e as Error).message);}}}>保存到资料库</button>}</div>}
 <p className="library-notice" role="status">{library.notice==='资料已保存在当前浏览器。'?'':library.notice}</p>
 {notice&&<p className="replay-note" role="status">{notice}</p>}<ErrorBanner message={error}/>
 {result&&<ReviewBrief key={key} recordKey={key} example={e06} onChoose={checkPrior}/>}
 <div className="review-desk" data-has-result={!!result}>
 {result&&<div className="dimension-nav" role="group" aria-label="当前复核维度">{SCORED_DIMENSIONS.map((id,i)=>{const d=result.dimensions.find(d=>d.id===id)!,v=mine.find(r=>r.dimension===id);return <button key={id} aria-pressed={dimension===id} onClick={e=>chooseDimension(id,e.detail>0)}><span><i>{String(i+1).padStart(2,'0')}</i>{DIMENSIONS[id].labelZh}</span><b>{d.score}/5</b><small>{REVIEW_STATES[v?.state??'unreviewed']}</small></button>;})}</div>}
 <div className="review-mobile-tabs" role="group" aria-label="工作区面板"><button aria-pressed={mobile==='source'} onClick={()=>mobileSet('source')}>原文</button><button aria-pressed={mobile==='review'} onClick={()=>hasQuoteReturn?returnToComment():mobileSet('review')}>当前评语与复核</button></div>
 <div className="eval-workspace focused-workspace" data-mobile={mobile}>
 <section className="eval-source source-column" aria-label="当前原文"><div className="review-heading"><h2>原文</h2><span>{text.length} 字</span></div>
 {result?<>{hasQuoteReturn&&<button className="quote-return" onClick={returnToComment}>← 返回这条评语 · {DIMENSIONS[dimension].labelZh}</button>}{hasQuoteReturn&&selected&&<p className="quote-context">{fragment?'评语 · 开场在半句话处中断，缺少完整的起承转合。':selected.comment}</p>}<article ref={sourceDoc} className="source-document" tabIndex={0} aria-label="原文与定位引用">{located?<>{text.slice(0,located.start)}<mark data-source-match>{text.slice(located.start,located.end)}</mark>{text.slice(located.end)}</>:text}</article><details className="edit-source"><summary>修改原文（使当前评测失效）</summary><textarea aria-label="修改原文" aria-invalid={!!sourceCapacityError} aria-describedby={sourceCapacityError?"source-capacity":undefined} value={text} disabled={busy} onChange={e=>editText(e.target.value)} rows={9}/></details></>:<label className="review-field">待评原文<textarea aria-label="待评原文" aria-invalid={!!sourceCapacityError} aria-describedby={sourceCapacityError?"source-capacity":undefined} value={text} disabled={busy} onChange={e=>editText(e.target.value)} rows={15}/></label>}
 {sourceCapacityError&&(origin==='own'?<p id="source-capacity" className="source-capacity-error" role="alert">{sourceCapacityError} 当前没有有效新评测，旧记录仍保留。</p>:<p id="source-capacity" className="replay-note">这份旧报告超过新任务的20000字符上限，全文仍可复核与导出；发起新任务需另建较短文本。</p>)}
 <p className="replay-note">{origin==='external'?`${fileName} · 模型、时间与原分为文件声明，未作认证。`:origin==='history'?replayItem(sampleId).note:'修改原文后需重新评测或导入匹配的结果。'}</p>
 <details className="record-meta"><summary>原始记录声明</summary>{result&&<p>{result.meta.model} · {result.meta.time_basis==='import-time'?'导入时间（外部运行时间未声明）：':''}{result.meta.at}{origin==='external'?' · 仅为文件声明，未经认证':''}</p>}</details><div className="review-actions">{hasKey?<button onClick={run} disabled={busy||!text.trim()||!!sourceCapacityError}>{busy?'正在评测…':'使用已配置接口评测'}</button>:sourceCapacityError?<span className="replay-note">新评测任务限20000字符；完整输入保留，可先另存后精简。</span>:<button onClick={()=>openMaterial('external')}>用已有AI评测这段原文 ↗</button>}{busy&&<button onClick={()=>request.current?.abort()}>取消</button>}{loaded&&!hasKey&&<button onClick={()=>document.getElementById("interface-settings")?.click()}>配置接口（可选）</button>}</div>
 </section>
 <section ref={resultPanel} id="review-workspace" tabIndex={-1} className="eval-results review-column" aria-label="当前维度评语与复核">{result&&selected?<>
 <div className="current-dimension"><div><p>当前维度 · 原始评分</p><h2>{DIMENSIONS[dimension].labelZh}</h2></div><a className="rubric-jump" href="#current-rubric">核对评分档 ↓</a><strong>{selected.score}<small>/5</small></strong></div>

 {fragment&&<p className="editor-translation" lang="zh-CN"><span>中文释义</span>这段开场在半句话处中断，缺少完整的起承转合。</p>}
 {fragment&&!en?<details className="judge-source"><summary>查看英文原评语</summary><p className="judge-comment" lang="en">{selected.comment}</p></details>:<p className="judge-comment">{selected.comment||'原记录没有评语。'}</p>}
 {!fragment&&!en&&commentGloss(selected)&&<p className="comment-gloss"><span>评语释义 · 随记录提供</span>{commentGloss(selected)}</p>}
 <div className="quote-list">{!selected.evidence.length&&<p className="evidence-gap">原评语未附引文，请独立核查。</p>}
 {selected.evidence.map((q,i)=>{
   const offset=current?.anchors?.[i],found=quotes[i].resolve(offset);
   return <button key={i} aria-pressed={q===quote} onClick={e=>locateQuote(q,e.currentTarget)}>
     <span>“{q}”</span><small>{found&&quotes[i].count===1?'定位到原文 ↗':quotes[i].status(offset)+(found?' ↗':'')}</small>
   </button>;
 })}</div>
 {quotes[quoteIndex]&&<CitationPicker key={key+dimension+quoteIndex} matches={quotes[quoteIndex]} source={text} anchor={anchor} onPick={pickPassage} disabled={!reviews.ready}/>}
 {awaitingBrief?<div className="brief-gate" data-zh="">
   {trial&&<p>{en?'Portfolio opinion · awaiting your confirmation':'官网试玩意见待确认，尚未计入复核。'}</p>}
   <button type="button" onClick={()=>{const b=document.querySelector<HTMLButtonElement>('#brief-choice button');b?.focus({preventScroll:true});b?.scrollIntoView({block:'center'});}}>{en?'Choose a brief above, or select Unknown ↑':'先选交付用途，也可选「暂不确定」 ↑'}</button>
 </div>:<>
 <div id="evidence-review"><EvidenceReview trial={trial} key={key+dimension+reviewContexts.items[key]?.purpose} recordKey={key} sourceText={text} result={result} dimension={dimension} quote={quote} sourceLabel={sourceLabel} conditions={conditions} importMeta={origin==='external'?importMeta:undefined} compact><ReviewApplicability key={key} recordKey={key} dimension={dimension}/></EvidenceReview></div>
 </>}
 {fragment&&<details className="brief-lesson"><summary>对照两种交付要求与参考分</summary><ScopeExercise key={reviewContexts.items[key]?.purpose??"undeclared"} result={result} trial={trial}/></details>}
 <p className="record-boundary">人工意见单独保存在本机。可在「人工记录管理」中清除，原始评分不变。</p>
 <button className="next-review"  disabled={!next} onClick={e=>next&&chooseDimension(next,e.detail>0)}>{next?'下一项待复核 →':'五维已复核，可导出报告'}</button>
 <section id="current-rubric" className="rubric-neighbors" aria-label="当前与相邻评分档"><div className="rubric-neighbors-heading"><h3>当前档与相邻档</h3><span>沿用原五维量表</span></div><ol>{DIMENSIONS[dimension].anchors.map((anchor,i)=>({anchor,score:i+1})).filter(a=>Math.abs(a.score-selected.score)<=1).map(a=><li key={a.score} data-current={a.score===selected.score}><b>{a.score}<small> / 5{a.score===selected.score?' · 原分':''}</small></b><span>{a.anchor}</span></li>)}</ol><details className="rubric-inspect"><summary>展开全部五档与评分视角</summary><p className="replay-note">{DIMENSIONS[dimension].lens} 外部记录是否实际使用本量表，由导入声明决定。</p><ol>{DIMENSIONS[dimension].anchors.map((anchor,i)=><li key={i} data-current={i+1===selected.score}><b>{i+1}分</b><span>{anchor}</span></li>)}</ol></details><a className="rubric-return" href="#evidence-review">回到当前判断 ↑</a></section>
 <details className="safety-detail"><summary>原始安全分类（不作为发布许可）</summary><SafetyCard s={result.safety}/></details>
 {pendingReport?.key===key&&<div className="scope-trial" role="alert"><p>{DIMENSIONS[pendingReport.draft.dimension].labelZh}还有未保存的{pendingReport.draft.kind==='reason'?'适用性说明':'处理项'}。草稿不会随报告导出。</p>
   <button onClick={()=>revisit(pendingReport.draft)}>回去检查并保存</button>
   <button onClick={()=>exportConfirmed(pendingReport.format)}>只导出已确认内容</button>
 </div>}
 <ReviewReportActions disabled={!reviews.ready} canClear={mine.length>0} onMarkdown={()=>requestReport('md')} onJson={()=>requestReport('json')} onClear={()=>storeReviews(reviews.items.filter(r=>r.key!==key))}/>
 </>:<div className="review-empty">{busy?'等待本次返回，不展示旧分数。':'当前原文没有有效评测。请导入匹配的结果，或配置接口后明确发起评测；原文不会被历史样本替换。'}</div>}</section></div></div>
 <Link className="regression-link" href="/bad-cases/">{en?"Can a fix introduce a new dispute? Try a regression check →":"解决一条争议，会不会带来另一条？做一次回归对照 →"}</Link>
 <DiaryJudge/>
 <section className="calibration-strip" aria-label="裁判校准总览"><strong>裁判校准</strong>
 {groups.map(g=>g.rows.length?<button key={g.label} disabled={busy} onClick={()=>inspect(g.rows[0])}>{g.label} <b>{g.rows.length}</b> ↗</button>:<span key={g.label}>{g.label} <b>0</b></span>)}
 {groups[1].rows.length===0&&sampleForAudit&&<button disabled={busy} onClick={()=>inspect(sampleForAudit)}>抽查一条历史评语 →</button>}
 <details><summary>统计口径</summary>历史材料与本机资料库按记录去重。前两项来自人工判断，缺少引文单独计数，可重叠。</details>
 </section>
 {result&&<><details className="review-record-inspector"><summary>完整概况、参考均分与校准记录</summary><ApplicableReference result={result} judgments={pendingDimensions(reviewContexts.items[key]).length?undefined:reviewContexts.items[key]?.judgments} source="当前模型记录的单篇复核声明"/><CalibrationSummary key={key} recordKey={key} sourceText={text} result={result}/><ReviewOverview/></details><Link className="manual-task-entry" href="/workspace/" onClick={e=>{if(text.length>MAX_NEW_SOURCE_CHARS){e.preventDefault();noticeSet("改稿工作区的新文稿限20000字符；这份旧报告仍可复核和导出，原文未截断。");return;}const prior=readTabDraft("manuscript-new",{text:"",name:"",purpose:"undeclared"}).value;if(prior.text&&prior.text!==text&&!window.confirm("人工文稿入口已有未提交原文。是否替换该草稿？已保存版本和原始评测不受影响。")){e.preventDefault();return;}if(prior.text!==text)writeTabDraft("manuscript-new",{text,name:"",purpose:reviewContexts.items[key]?.purpose||"undeclared"});}}>把这份原文放入改稿工作区 →</Link></>}
 </>;
}
