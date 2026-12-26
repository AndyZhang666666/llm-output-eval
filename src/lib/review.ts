import { PURPOSES, type Purpose, type ReviewContext } from "./review-context";
import { SCORED_DIMENSIONS } from "./dimensions";
import type { EvaluationResult, ScoredDimensionId } from "./types";
export const REVIEW_STORAGE = "llm-output-eval:reviews:v1";
export const REVIEW_STATES = {
  unreviewed: "待复核",
  supported: "证据支持该判断",
  unsupported: "证据不足或评语存疑",
  needs_context: "需要更多上下文",
} as const;
export type ReviewState = keyof typeof REVIEW_STATES;
export const CAUSES = {
  standard: ["标准不适用", "先注明交付用途，给开场与完整短篇分别写出判分条件。"],
  context: ["上下文缺失", "索要缺失段落，确认交付范围后再判断。"],
  evidence: ["证据不足", "补充能定位的原句，说明它如何支持这条评语。"],
  reasoning: ["推理跳步", "拆开事实和推论，找一个能推翻结论的反例。"],
} as const;
export type Cause = keyof typeof CAUSES;
type Decision = {
  cause?: Cause;
  carriedFrom?: Purpose;
  state: ReviewState;
  note: string;
  /** Optional human reference; never replaces the original model score. */
  humanScore?: number;
  /** Index in this dimension's evidence array → confirmed source UTF-16 offset. */
  anchors?: Record<string,number>;
  updatedAt: string;
};
export type Review=Decision & {
  key:string;
  dimension:ScoredDimensionId;
  previous?:(Decision & {purpose:Purpose})[];
};
export function switchReviewPurpose(items:Review[],key:string,from:Purpose,to:Purpose):Review[]{
  return items.map(r=>{
    if(r.key!==key||from===to)return r;
    const {dimension,previous=[],...decision}=r;
    const next=previous.find(p=>p.purpose===to);
    const prior=previous.filter(p=>p.purpose!==to&&p.purpose!==from);
    if(decision.state!=='unreviewed'||decision.note||decision.humanScore!==undefined)
      prior.push({...decodeDecision(decision),purpose:from});
    const value:Decision=next?decodeDecision(next)
      :{state:'unreviewed',note:'',anchors:r.anchors,updatedAt:new Date().toISOString()};
    return {key,dimension,...value,...(prior.length?{previous:prior}:{})};
  });
}
// Confirm exactly one decision. Applicability and human scores require independent review.
export function confirmPrevious(r:Review,from:Purpose):Review {
  const old=r.previous?.find(p=>p.purpose===from);
  if(!old||old.state==='unreviewed'||r.state!=='unreviewed'||r.note||r.humanScore!==undefined)
    throw Error('当前维度已有记录或此前意见不可用');
  return {...r,state:old.state,note:old.note,cause:old.cause,carriedFrom:from,
    anchors:old.anchors,updatedAt:new Date().toISOString()};
}

export function briefSummary(rows:Review[],context?:ReviewContext) {
  const pending=rows.filter(r=>r.state==='unreviewed'&&r.previous?.some(p=>p.state!=='unreviewed'));
  return {
    purpose: context?.purpose??'undeclared',
    reviewed:rows.filter(r=>r.state!=='unreviewed').length,
    earlier:rows.reduce((n,v)=>n+(v.previous??[]).filter(p=>p.state!=='unreviewed').length,0),
    pending:pending.map(v=>v.dimension)
  };
}

export function recordKey(
  sample: string,
  index: number,
  text: string,
  result: EvaluationResult,
) {
  let hash = 2166136261;
  for (const ch of text + JSON.stringify(result.dimensions)) {
    hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  }
  return [
    sample,
    index,
    result.meta.model,
    result.meta.at,
    (hash >>> 0).toString(16),
  ].join(":");
}
export function decodeReviews(raw: string | null): Review[] {
  if (!raw) return [];
  if (raw.length > 5 * 1024 * 1024) throw Error("复核记录过大");
  const p: unknown = JSON.parse(raw);
  if (
    !p ||
    typeof p !== "object" ||
    !("version" in p) ||
    p.version !== 1 ||
    !("items" in p) ||
    !Array.isArray(p.items) ||
    p.items.length > 500
  )
    throw Error("复核记录格式不支持");
  return p.items.map((x:Review)=>{
    if(!x||typeof x.key!=='string'||x.key.length>800||!SCORED_DIMENSIONS.includes(x.dimension))throw Error('复核字段不支持');
    if(x.previous!==undefined&&(!Array.isArray(x.previous)||x.previous.length>3))throw Error('复核用途历史无效');
    const previous=x.previous?.map(v=>{
      if(!v||typeof v.purpose!=='string'||!Object.hasOwn(PURPOSES,v.purpose))throw Error('复核用途历史无效');
      return {...decodeDecision(v),purpose:v.purpose};
    });
    if(previous&&new Set(previous.map(v=>v.purpose)).size!==previous.length)throw Error('复核用途重复');
    return {key:x.key,dimension:x.dimension,...decodeDecision(x),...(previous?.length?{previous}:{})};
  });
}
function decodeDecision(x:Decision):Decision{
    if (
      !x ||
      typeof x.state !== 'string'|| !Object.hasOwn(REVIEW_STATES, x.state) ||
      (x.cause!==undefined && (typeof x.cause!=='string'||!Object.hasOwn(CAUSES,x.cause)||!['unsupported','needs_context'].includes(x.state))) ||
      (x.carriedFrom!==undefined && (typeof x.carriedFrom!=='string'||!Object.hasOwn(PURPOSES,x.carriedFrom)||x.state==='unreviewed')) ||
      typeof x.note !== "string" ||
      x.note.length > 500 ||
      (x.humanScore !== undefined && (!Number.isInteger(x.humanScore) || x.humanScore < 1 || x.humanScore > 5)) ||
      typeof x.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(x.updatedAt))
    )
      throw Error("复核字段不支持");
    if(x.anchors!==undefined&&(!x.anchors||typeof x.anchors!=='object'||Array.isArray(x.anchors)||
      Object.entries(x.anchors).some(([index,offset])=>! /^(0|[1-9]\d?)$/.test(index)||!Number.isInteger(offset)||offset<0||offset>=600000)))
      throw Error('引文定位记录无效');
    return {
      ...(x.cause?{cause:x.cause}:{}),
      ...(x.carriedFrom?{carriedFrom:x.carriedFrom}:{}),
      ...(x.anchors?{anchors:x.anchors}:{}),
      state: x.state,
      note: x.note,
      ...(x.humanScore === undefined ? {} : {humanScore: x.humanScore}),
      updatedAt: x.updatedAt,
    };
}
export function reviewReport(
  key: string,
  sourceText: string,
  result: EvaluationResult,
  items: Review[],
) {
  return {
    version: 1,
    recordKey: key,
    reviews: items.filter((x) => x.key === key),
    sourceText,
    originalResult: result,
    limits: [
      "复核为访客在本机记录的判断，不改动原始评分或历史校验指标",
      "引用定位允许标点、空白与大小写归一；定位成功不等于论证成立",
      "未复核不等于通过，安全分类不等于发布许可",
    ],
  };
}
let lastExportUrl:string|undefined;
export function downloadText(text:string,name:string,type='text/markdown;charset=utf-8'){
 if(lastExportUrl)URL.revokeObjectURL(lastExportUrl);
 const url=URL.createObjectURL(new Blob([text],{type}));lastExportUrl=url;
 const a=document.createElement('a');a.href=url;a.download=name;a.click();
 window.dispatchEvent(new CustomEvent('eval-export',{detail:{url,name}}));
}
export function downloadJson(value:unknown,name:string){downloadText(JSON.stringify(value,null,2),name,'application/json');}
