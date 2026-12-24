"use client";
import {useState} from 'react';
import {useReviewContexts,saveReviewContext} from '@/lib/context-store';
import {currentReviews,storeReviews} from '@/lib/review-store';
import {switchReviewPurpose} from '@/lib/review';
import {applicabilityDraft,pendingDimensions,switchPurpose,PURPOSES,APPLICABILITY,type Purpose,type Applicability} from '@/lib/review-context';
import {useTabDraft} from '@/lib/use-tab-draft';
import {DIMENSIONS} from '@/lib/dimensions';
import type {ScoredDimensionId} from '@/lib/types';

export function ReviewApplicability({recordKey,dimension}:{recordKey:string;dimension:ScoredDimensionId}){
 const store=useReviewContexts(),context=store.items[recordKey],[notice,setNotice]=useState('');
 const purpose=context?.purpose??'undeclared';
 const pending=pendingDimensions(context);
 function select(next:Purpose){
   try{
     const existing=currentReviews();
     saveReviewContext(recordKey,switchPurpose(context,next));
     if(existing.some(r=>r.key===recordKey))storeReviews(switchReviewPurpose(existing,recordKey,purpose,next));
     setNotice('');
   }catch(error){setNotice((error as Error).message);}
 }
 return <section className="review-applicability">
  <label className="review-field">这份材料用来做什么？
    <select aria-label="模型记录的材料用途" disabled={!store.ready} value={purpose} onChange={e=>select(e.target.value as Purpose)}>
      {Object.entries(PURPOSES).map(([id,label])=><option value={id} key={id}>{label}</option>)}
    </select>
  </label>
  <p className="purpose-warning" role="status">{pending.length
    ?'换了用途，'+pending.map(id=>DIMENSIONS[id].labelZh).join('、')+'的适用性待确认。暂不剔除分数。'
    :purpose==='opening'||purpose==='other'?'片段未必需要完整的结尾。保留模型原分，按当前用途独立复核。'
    :purpose==='complete'?'若已确认收到全文，请按完整短篇重新核对。':'用途尚未声明，不默认完整性标准适用。'}</p>
  <ApplicabilityEditor key={recordKey+dimension+store.ready+purpose} recordKey={recordKey} dimension={dimension}/>
  <p role="status" className="replay-note">{notice||store.notice}</p>
 </section>;
}
function ApplicabilityEditor({recordKey,dimension}:{recordKey:string;dimension:ScoredDimensionId}){
 const store=useReviewContexts(),context=store.items[recordKey],saved=context?.judgments.find(j=>j.dimension===dimension),[initial]=useState(()=>({applicability:saved?.applicability||'needs_context',reason:saved?.reason||''}));
 const [draft,setDraft,status]=useTabDraft(applicabilityDraft(recordKey,dimension,context),initial),[notice,setNotice]=useState('');
 return <details><summary>这条{DIMENSIONS[dimension].labelZh}判断，适不适用？{saved?' · 已记录':''}</summary>
 {context?.previous?.map(s=>{
  const old=s.judgments.find(j=>j.dimension===dimension);
  return old?<p key={s.purpose} className="prior-scope">此前 · {PURPOSES[s.purpose]} · {APPLICABILITY[old.applicability]}。{old.reason}</p>:null;
 })}
 <label className="review-field">人工判断的适用性<select aria-label="原判断适用性" value={draft.applicability} onChange={e=>setDraft({...draft,applicability:e.target.value as Applicability})}>{Object.entries(APPLICABILITY).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label className="review-field">原因{draft.applicability==='not_applicable'?'（必填）':'（选填）'}<textarea aria-label="原判断适用性原因" rows={2} maxLength={500} value={draft.reason} onChange={e=>setDraft({...draft,reason:e.target.value})}/></label><button disabled={!store.ready||!status.ready} onClick={()=>{try{saveReviewContext(recordKey,{...context,purpose:context?.purpose||'undeclared',judgments:[...(context?.judgments||[]).filter(j=>j.dimension!==dimension),{dimension,applicability:draft.applicability,reason:draft.reason}],updatedAt:new Date().toISOString()});setNotice('适用性已另存，原始模型评分保持。');}catch(error){setNotice((error as Error).message);}}}>保存适用性说明</button><p role="status" className="replay-note">{notice||status.notice}</p></details>;
}
