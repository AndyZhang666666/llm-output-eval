"use client";
import Link from "next/link";
import {useEffect, useState} from 'react';
import {DIMENSIONS, SCORED_DIMENSIONS} from '@/lib/dimensions';
import type {ScoredDimensionId} from '@/lib/types';
import {compareReviews, summarizeChanges, TRANSITIONS, type Opinions, type Transition} from '@/lib/regression';
import {CAUSES, REVIEW_STATES, recordKey} from '@/lib/review';
import {useReviews} from '@/lib/review-store';
import {useReviewContexts} from '@/lib/context-store';
import {REPLAY_ITEMS} from '@/lib/replay';
import {initializeLibrary,useLibrary} from '@/lib/library-store';
import {PURPOSES} from '@/lib/review-context';
import {briefEn, stateEn, causesEn, useEnglish} from './ReviewBrief';

function Grid({summary,onPick,active}:{summary:ReturnType<typeof summarizeChanges>;onPick?:(id:ScoredDimensionId)=>void;active?:ScoredDimensionId}){
 const en=useEnglish();
 const labels=en?stateEn:REVIEW_STATES;
 const outcomes=(Object.keys(TRANSITIONS) as Transition[]).filter(key=>summary.counts[key]);
 return <>
  <div className="outcome-line" aria-live="polite">{outcomes.map(key=>
    <span key={key} data-change={key}><b>{summary.counts[key]}</b> {TRANSITIONS[key][en?1:0]}</span>
  )}</div>
  <div className="outcome-row outcome-header"><span>{en?'Dimension':'维度'}</span><span>{en?'Before':'前次'}</span><span>{en?'After':'本次'}</span><span>{en?'Review change':'争议变化'}</span></div>
  {summary.rows.map(({id,a,b,change})=>{
   const title=en?DIMENSIONS[id].label:DIMENSIONS[id].labelZh;
   return <div className="outcome-row" key={id}>
    {onPick?<button type="button" aria-pressed={active===id} onClick={()=>onPick(id)}>{title} ↘</button>:<strong>{title}</strong>}
    <span>{labels[a]}</span><span>{labels[b]}</span>
    <b data-change={change}>{TRANSITIONS[change][en?1:0]}</b>
   </div>;
  })}
  <small>{en?'“Resolved” means the reviewer now supports that dimension. Neither a higher score nor an unchecked comment counts as a fix.':'“解决”表示这次复核已支持该维评语。涨分、未复核或缺上下文都不能证明问题解决。'}</small>
 </>;
}

export function PairRegression({result,onPick,active}:{result:ReturnType<typeof compareReviews>;onPick:(id:ScoredDimensionId)=>void;active:ScoredDimensionId}){
 const en=useEnglish();
 return <section data-zh="" className="regression-board">
  <h2>{en?'Review changes · A → B':'同文回归 · A → B'}</h2>
  {result.reason===null?<><p>{en?'Same text, brief and declared rubric. Check each original judgment below. Other conditions may differ.':'同一原文、同一用途、同一声明量表。点维度核对两侧原评语，其他条件可能不同。'}</p>
   <Grid summary={result} onPick={onPick} active={active}/></>:<p>{result.explanation[en?1:0]}</p>}
 </section>;
}

const initial:Opinions={persona:'supported',coherence:'unsupported',dialogue:'supported',structure:'unsupported'};
const revised:Opinions={persona:'supported',coherence:'unsupported',dialogue:'unsupported',pacing:'supported',structure:'supported'};

export function DisputeLab(){
 const en=useEnglish(),library=useLibrary(),reviews=useReviews(),contexts=useReviewContexts();
 const [view,setView]=useState<'local'|'example'>();
 const [checked,setChecked]=useState(false),[dim,select]=useState<ScoredDimensionId|'all'>('all');
 useEffect(()=>{void initializeLibrary();},[]);
 const issues=reviews.items.filter(r=>r.state==='unsupported'||r.state==='needs_context');
 const source=view??(issues.length?'local':'example');
 const records=new Map([
  ...REPLAY_ITEMS.flatMap(item=>item.runs.map((r,i)=>[recordKey(item.id,i,item.text,r),{name:item.id.toUpperCase()+' · '+(i+1),query:i===0?'sample='+item.id:''}] as const)),
  ...library.data.records.map(r=>[r.key,{name:r.name,query:'record='+encodeURIComponent(r.key)}] as const)
 ]);
 const rows=issues.filter(r=>dim==='all'||r.dimension===dim);
 return <section className="regression-board" data-zh="">
  <div className="regression-title"><h2>{en?'Which judgment needs a recheck?':'哪一条评语需要返工？'}</h2>
   <div role="group" className="brief-options">
    <button aria-pressed={source==='example'} onClick={()=>setView('example')}>{en?'Rule example':'规则演练'}</button>
    <button aria-pressed={source==='local'} onClick={()=>setView('local')}>{en?'My disputes':'我的争议'} · {issues.length}</button>
   </div>
  </div>
  {source==='example'?<>
   <p>{en?'Fictional exercise · same opening, same rubric. The original judge faulted an absent ending. The new comment only flags a mid-sentence cut.':'虚构演练 · 同一段开场，同一把尺。旧评语指责没有结局，新评语只指出原文断在半句。'}</p>
   <div className="regression-test">
    <span>{en?'One more issue: the new judge invents a line of dialogue.':'再核对一句。新评语引用了原文里没有的对话。'}</span>
    <button aria-pressed={checked} onClick={()=>setChecked(x=>!x)}>{checked?(en?'Undo example':'撤回演练'):(en?'Dispute the dialogue':'将对话标为存疑')}</button>
   </div>
   <Grid summary={summarizeChanges(initial,{...revised,dialogue:checked?'unsupported':'unreviewed'})}/>
   <small>{en?'Illustrative rules only. No model call or saved reviews.':'两组人工判断仅用于演练，未调用模型，不计入本机记录。'}</small>
  </>:<>
   <p>{en?'Disputed and missing-context decisions for the current brief, including high scores.':'只统计当前用途下的存疑与待补上下文，高分也可以有争议。'}</p>
   <div className="brief-options">
    {(['all',...SCORED_DIMENSIONS] as const).map(id=><button key={id} onClick={()=>select(id)} aria-pressed={dim===id}>
     {id==='all'?(en?'All':'全部'):en?DIMENSIONS[id].label:DIMENSIONS[id].labelZh} · {issues.filter(r=>id==='all'||r.dimension===id).length}
    </button>)}
   </div>
   {rows.length===0&&<p>{en?'No disputes in this filter. Unreviewed items remain open.':'筛选范围内暂无争议，未复核的维度仍待查。'} <Link href="/?sample=e06&dimension=structure">{en?'Check E06':'去核对 E06'} ↗</Link></p>}
   {rows.map(r=>{
    const record=records.get(r.key),cause=r.cause?(en?causesEn:CAUSES)[r.cause]:undefined;
    return <div className="dispute-line" key={r.key+r.dimension}>
     <div><b>{record?.name||(en?'Local review':'本机复核')} · {en?DIMENSIONS[r.dimension].label:DIMENSIONS[r.dimension].labelZh}</b>
      <small>{(en?briefEn:PURPOSES)[contexts.items[r.key]?.purpose??'undeclared']} · {(en?stateEn:REVIEW_STATES)[r.state]}</small></div>
     <div><b>{cause?.[0]||(en?'Unclassified':'暂未归因')}</b>{r.note&&<p>{r.note}</p>}
      {cause&&<p>{cause[1]}</p>}</div>
     {record?.query?<Link href={'/?'+record.query+'&dimension='+r.dimension}>{en?'Recheck':'重新核对'} ↗</Link>:<small>{en?'Open the original record to recheck.':'请打开原记录核对'}</small>}
    </div>;
   })}
  </>}
  <Link href="/compare/">{en?'Compare two saved reviews':'用两份已评记录做回归对照'} →</Link>
 </section>;
}
