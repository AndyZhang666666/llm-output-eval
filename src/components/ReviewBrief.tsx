"use client";
import { useState, useSyncExternalStore } from "react";
import { DIMENSIONS } from "@/lib/dimensions";
import type { ScoredDimensionId } from "@/lib/types";
import { currentContexts, saveReviewContext, useReviewContexts } from "@/lib/context-store";
import { PURPOSES, switchPurpose, type Purpose } from "@/lib/review-context";
import { currentReviews, storeReviews, useReviews } from "@/lib/review-store";
import { briefSummary, CAUSES, confirmPrevious, REVIEW_STATES, switchReviewPurpose, type Review } from "@/lib/review";

function subscribe(cb:()=>void){
  document.addEventListener('demo-language',cb);
  return ()=>document.removeEventListener('demo-language',cb);
}
export function useEnglish(){
  return useSyncExternalStore(subscribe,()=>document.documentElement.lang==='en',()=>false);
}
export const briefEn={complete:'Full story',opening:'Opening / excerpt',other:'Other',undeclared:'Unknown'};
export const stateEn={supported:'Supported',unsupported:'Disputed',needs_context:'Need context',unreviewed:'Not reviewed'};
export const causesEn={
  standard:['Wrong criterion','Specify separate expectations for openings and complete stories.'],
  context:['Missing context','Request the missing passage and confirm the brief before reviewing.'],
  evidence:['Insufficient evidence','Locate a quotation and explain how it supports the comment.'],
  reasoning:['Logical leap','Separate observation from inference. Look for a counterexample.']
};
export function ReviewBrief({recordKey,example,onChoose}:{recordKey:string;example:boolean;onChoose:(d:ScoredDimensionId)=>void}){
  const store=useReviewContexts(),context=store.items[recordKey],reviews=useReviews(),[error,setError]=useState('');
  const en=useEnglish();
  const summary=briefSummary(reviews.items.filter(r=>r.key===recordKey),context);
  function select(next:Purpose){
    try{
      const existing=currentReviews(),prior=currentContexts()[recordKey];
      if(prior?.purpose===next)return;
      const switched=switchReviewPurpose(existing,recordKey,prior?.purpose??'undeclared',next);
      saveReviewContext(recordKey,switchPurpose(prior,next));
      if(existing.some(r=>r.key===recordKey))storeReviews(switched);
      setError('');
    }catch(e){setError((e as Error).message);}
  }
  const caption=example && (!context||context.purpose==='undeclared')?
    (en?'The text stops mid-sentence. Do we know an ending was required?':'原文断在半句。是否该有结尾，要看交付要求。'):
    example&&context?.purpose==='complete'?
    (en?'Check the file for truncation first. Only a complete submission can be judged for a missing ending.':'先排查文件截断。确认收到全文后，再判断作者是否漏写结尾。'):
    example&&context?.purpose==='opening'?
    (en?'An opening can leave the ending open. A cut-off sentence still needs checking.':'开场可以留悬念。半句话突然中断，仍要核实是否漏传。'):
    (en?'A change of brief keeps earlier decisions separate. Scores stay fixed.':'不同用途独立复核，原始评分保留。');
  return <section className="brief-rail" data-zh="" id="brief-choice">
    <div className="brief-options" role="group" aria-label={en?'Intended use':'材料用途'}>
      <strong>{en?'What should this text deliver?':'这份材料要交付什么？'}</strong>
      {(['complete','opening','other','undeclared'] as const).map(p=>
        <button type="button" key={p} disabled={!store.ready||!reviews.ready} aria-pressed={context?.purpose===p}
          onClick={()=>select(p)}>{en?briefEn[p]:p==='undeclared'?'暂不确定':p==='other'?'其他':PURPOSES[p]}</button>)}
    </div>
    <p aria-live="polite">{caption}</p>
    {summary.pending.length>0&&<div className="brief-pending">{en?'Prior decisions awaiting review':'此前判断待核对'}
      {summary.pending.map(id=><button key={id} onClick={()=>onChoose(id)}>{en?DIMENSIONS[id].label:DIMENSIONS[id].labelZh} ↗</button>)}
    </div>}
    {(error||/旧存储/.test(store.notice))&&<p role="alert">{error||store.notice}</p>}
  </section>;
}

export function PriorReview({review}:{review:Review}){
  const en=useEnglish(),context=useReviewContexts().items[review.key],purpose=context?.purpose??'undeclared';
  const [message,setMessage]=useState('');
  const canAdopt=review.state==='unreviewed'&&!review.note&&review.humanScore===undefined;
  function adopt(from:Purpose){
    try{
      const live=currentReviews();
      if(!live.includes(review)||currentContexts()[review.key]?.purpose!==context?.purpose)throw Error(en?'Record changed. Review it again.':'记录已更新，请重新核对。');
      storeReviews(live.map(r=>r===review?confirmPrevious(r,from):r));
      setMessage('');
    }catch(e){setMessage((e as Error).message);}
  }
  if(!review.previous?.length)return null;
  return <section className="brief-history" data-zh="" id="brief-history">
    <strong>{en?'Current · ':'本次 · '}{(en?briefEn:PURPOSES)[purpose]}　{(en?stateEn:REVIEW_STATES)[review.state]}</strong>
    {review.carriedFrom&&<p role="status">{en?'Confirmed from ':'已确认沿用自 '}{(en?briefEn:PURPOSES)[review.carriedFrom]}</p>}
    <details open={review.state==='unreviewed'||undefined}>
      <summary>{en?'Other briefs · excluded':'查看其他用途下的判断 · 不计入本次'}</summary>
      {review.previous.map(p=><div key={p.purpose}>
        <b>{(en?briefEn:PURPOSES)[p.purpose]} · {(en?stateEn:REVIEW_STATES)[p.state]}</b>
        {p.cause&&<p>{(en?causesEn:CAUSES)[p.cause][0]}</p>}
        {p.note&&<p>{p.note}</p>}
        {p.humanScore&&<p>{en?'Prior human score ':'此前参考分 '}{p.humanScore}/5</p>}
        {canAdopt&&p.state!=='unreviewed'&&<>
          <small>{en?'Confirm only this opinion, cause, note and passage. Recheck applicability and human score separately.':'只沿用这一维的意见、归因、备注和引文位置。适用性与参考分另判。'}</small>
          <button type="button" onClick={()=>adopt(p.purpose)}>{en?'Confirm for this brief':'确认沿用这条判断'}</button>
        </>}
      </div>)}
    </details>
    {message&&<p role="alert">{message}</p>}
  </section>;
}
