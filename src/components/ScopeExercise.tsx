"use client";

import {useState} from 'react';
import {applicableReference} from '@/lib/task-loops';
import {REVIEW_STATES,type ReviewState} from '@/lib/review';
import type {EvaluationResult} from '@/lib/types';

export function ScopeExercise({result,trial}:{result:EvaluationResult;trial?:ReviewState}){
  const [vote,setVote]=useState('');
  const preview=applicableReference(result,[{dimension:'structure',applicability:'not_applicable'}]);
  return <aside className="scope-exercise" aria-label="同文不同任务">
    {trial&&<p>官网试玩 · {REVIEW_STATES[trial]}　<span>请在下方核对本机记录</span></p>}
    <strong>只凭这条评语，你会要求作者重写吗？</strong>
    <div className="scope-votes">
      {['先退回','先问用途'].map(v=><button type="button" key={v} aria-pressed={vote===v} onClick={()=>setVote(v)}>{v}</button>)}
    </div>
    <div aria-live="polite">{vote&&<>
      <p>{vote==='先退回'?'先确认交付要求。开场留悬念和缺交结尾，处理方式不同。':'只换交付要求，看看哪一部分批评仍然站得住。'}</p>
      <div className="scope-paths">
        <section><b>交一段开场</b><p>可以没有结局。核对半句中断是否为误截，暂不因缺结尾退稿。</p></section>
        <section><b>交完整短篇</b><p>先核实收到的是全文。若确实没有结尾，请作者补齐再审。</p></section>
      </div>
      <small>原始均分 {result.overall.toFixed(2)}。假设仅将结构标为不适用，另 {preview.count} 维参考均分 {preview.average?.toFixed(2)}。本次试判不会写入报告。</small>
    </>}</div>
  </aside>;
}
