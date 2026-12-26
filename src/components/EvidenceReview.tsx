"use client";
import Link from "next/link";
import { PriorReview, useEnglish, causesEn } from "./ReviewBrief";
import { DIMENSIONS } from "@/lib/dimensions";

import {
  CAUSES, type Cause, REVIEW_STATES,
  downloadJson,
  reviewReport,
  type Review,
  type ReviewState,
} from "@/lib/review";
import { useReviews, storeReviews, currentReviews } from "@/lib/review-store";
import type { EvaluationResult, ScoredDimensionId } from "@/lib/types";
import { ActionList } from './ActionList';
import { currentActions } from '@/lib/action-store';
import {currentContexts} from '@/lib/context-store';
import type {ImportRecord} from '@/lib/import-report';
import type { ComparisonConditions } from '@/lib/task-package';
import {ConfirmReviewAction} from './WorkbenchDialog';
export function EvidenceReview({
  recordKey,
  sourceText,
  result,
  dimension,
  quote,
  sourceLabel,
  conditions,
  importMeta,
  compact = false,
  trial,
  children,
}: {
  recordKey: string;
  sourceText: string;
  result: EvaluationResult;
  dimension: ScoredDimensionId;
  quote: string;
  sourceLabel?: string;
  conditions?: ComparisonConditions;
  importMeta?:Pick<ImportRecord,'transport'>;
  compact?: boolean;
  trial?: ReviewState;
  children?:React.ReactNode;
}) {
  const { items, ready, notice } = useReviews();
  const en=useEnglish();
  const current = items.find(
      (x) => x.key === recordKey && x.dimension === dimension,
    ),
    state = current?.state ?? "unreviewed",
    note = current?.note ?? "";
  const selected = result.dimensions.find((d) => d.id === dimension)!;
  const count = items.filter(
    (x) => x.key === recordKey && x.state !== "unreviewed",
  ).length;
  const store = storeReviews;
  function update(nextState: ReviewState, nextNote: string, cause:Cause|null=current?.cause??null, humanScore:number|null=current?.humanScore??null) {
    const prior = currentReviews();
    const entry: Review = {
      anchors: current?.anchors, previous: current?.previous,
      key: recordKey,
      dimension,
      state: nextState,
      note: nextNote.slice(0, 500),
      ...(humanScore === null ? {} : {humanScore}),
      ...(cause&&['unsupported','needs_context'].includes(nextState)?{cause}:{}),
      ...(current?.carriedFrom&&nextState===state&&nextNote===note&&cause===(current.cause??null)?{carriedFrom:current.carriedFrom}:{}),
      updatedAt: new Date().toISOString(),
    };
    store(
      [
        ...prior.filter(
          (x) => !(x.key === recordKey && x.dimension === dimension),
        ),
        entry,
      ].slice(-500),
    );
  }
  return (
    <section className="evidence-review" aria-label="原文证据复核">
      {!compact && <><div className="review-heading">
        <h2>核对原文与评语</h2>
        <span>已复核 {count}/5 维</span>
      </div>
      <p className="replay-note">
        当前维度：{DIMENSIONS[dimension].labelZh} · 原评分 {selected.score}
        /5。可点击右侧引用切换定位。
      </p></>}

      {!compact && <blockquote>{selected.comment || "原记录没有评语。"}</blockquote>}
      {current&&<PriorReview review={current}/>}
      {trial&&ready&&!current?.previous?.length&&<div className="scope-trial">
        <p>官网试玩 · {REVIEW_STATES[trial]}</p>
        {current&&state===trial?<span>与已记录判断一致</span>:
          <button type="button" onClick={()=>{
            if(current&&state!=='unreviewed'&&!window.confirm('用试玩判断替换本项人工结论？原分、备注和人工参考分均保留。'))return;
            update(trial,note);
          }}>确认记入这条复核</button>}
      </div>}
      {children}
      <fieldset className="review-decisions" disabled={!ready}>
        <legend>你的复核判断</legend>
          {Object.entries(REVIEW_STATES).map(([key, label]) => (
            <label key={key} data-selected={state===key}><input type="radio" name={'review-state-'+recordKey+'-'+dimension} checked={state===key} onChange={()=>update(key as ReviewState,note)}/><span>{key==='unreviewed'?'尚不能判断':label}</span></label>
          ))}
      </fieldset>
      {(state==='unsupported'||state==='needs_context')&&<div className="cause-editor" data-zh="">
        <label className="review-field">{en?'What needs fixing?':'争议出在哪里？'}
          <select value={current?.cause??''} onChange={e=>update(state,note,(e.target.value||null) as Cause|null)}>
            <option value="">{en?'Unclassified':'暂未归因'}</option>
            {Object.entries(en?causesEn:CAUSES).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {current?.cause&&<p role="status">{(en?causesEn:CAUSES)[current.cause][1]}</p>}
        <Link href="/bad-cases/">{en?'Check regressions by dimension':'按维度复查争议与回归'} ↗</Link>
      </div>}
      <label className="review-field">
        修改建议或复核备注
        <textarea
          maxLength={500}
          rows={3}
          value={note}
          disabled={!ready}
          onChange={(e) => update(state, e.target.value)}
          placeholder="例如：引用存在，但不能支撑‘没有可识别角色’这一判断。"
        />
      </label>
      <details className="human-reference" open={current?.humanScore!==undefined||undefined}>
        <summary>人工参考分与撤回 <span>{current?.humanScore===undefined?'选填 · 不改变模型原分':current.humanScore+' / 5'}</span></summary>
        <label className="review-field">人工参考分（选填，不是金标）<select aria-label="人工参考分" disabled={!ready} value={current?.humanScore ?? ''} onChange={e=>{
          const value=e.target.value===''?undefined:Number(e.target.value);
          update(state,note,current?.cause??null,value??null);
        }}><option value="">未填写</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>
        <p>模型原分 {selected.score}/5 · 人工参考 {current?.humanScore===undefined?'未填写':current.humanScore+'/5'} · 人工−模型 {current?.humanScore===undefined?'暂无':(current.humanScore-selected.score>0?'+':'')+(current.humanScore-selected.score)}</p>
        <small>状态与参考分分别记录；填分不等于证据已支持。撤回不改原分或独立处理项。</small>
        <ConfirmReviewAction disabled={!current} label="撤回本维度人工层" title="撤回当前维度的人工判断？" detail="将移除这一维所有用途的复核状态及引文位置、备注与人工参考分。模型原分、独立处理事项和其他维度保持。" confirmLabel="确认撤回本维度" onConfirm={()=>store(currentReviews().filter(x=>!(x.key===recordKey&&x.dimension===dimension)))}/>
      </details>
      <ActionList key={recordKey+dimension} recordKey={recordKey} dimension={dimension} evidence={quote} canAdd={state==='unsupported'||state==='needs_context'} showAll/>
      {(state==='unsupported'||state==='needs_context')&&<a className="scope-next" href="/demos/filing-eval/?sample=f05">如果每句话都对，却漏掉了关键限制呢？去核对一份公告 ↗</a>}
      <p className="replay-note" role="status">
        {notice}
      </p>
      {!compact&&<div className="review-actions">
        <button
          className="primary"
          disabled={!ready}
          onClick={() =>
            downloadJson(
              {...reviewReport(recordKey, sourceText, result, items),source:sourceLabel||"见原记录的来源声明",conditions,...importMeta,reviewContext:currentContexts()[recordKey],actions:currentActions().filter(a=>a.key===recordKey)},
              "eval-review.json",
            )
          }
        >
          导出本篇复核
        </button>
        <button
          disabled={!ready || !items.some((x) => x.key === recordKey)}
          onClick={() => store(items.filter((x) => x.key !== recordKey))}
        >
          清除本篇复核
        </button>
      </div>}
    </section>
  );
}
