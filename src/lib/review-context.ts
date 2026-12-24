import {SCORED_DIMENSIONS,DIMENSIONS} from './dimensions';
import type {ScoredDimensionId} from './types';

// A human interpretation layer: never part of an original result or its ID.
export const PURPOSES={undeclared:'用途未声明',complete:'完整短篇',opening:'开场 / 片段',other:'其他创意文本'} as const;
export type Purpose=keyof typeof PURPOSES;
export const APPLICABILITY={applicable:'适用于这次用途',not_applicable:'不适用于这次用途',needs_context:'需要更多上下文'} as const;
export type Applicability=keyof typeof APPLICABILITY;
export type ApplicabilityNote={dimension:ScoredDimensionId;applicability:Applicability;reason:string};
type Scope={purpose:Purpose;judgments:ApplicabilityNote[];updatedAt:string};
export type ReviewContext=Scope & {previous?:Scope[]};

/** Each purpose has its own decisions. Old reports have one active scope. */
export function switchPurpose(context:ReviewContext|undefined,purpose:Purpose):ReviewContext{
 const scopes=[...(context?.previous??[])];
 if(context?.judgments.length)scopes.push({purpose:context.purpose,judgments:context.judgments,updatedAt:context.updatedAt});
 const previous=scopes.filter(s=>s.purpose!==purpose);
 return {purpose,judgments:scopes.find(s=>s.purpose===purpose)?.judgments??[],updatedAt:new Date().toISOString(),...(previous.length?{previous}:{})};
}
export function pendingDimensions(context?:ReviewContext){
 return SCORED_DIMENSIONS.filter(id=>context?.previous?.some(s=>s.judgments.some(j=>j.dimension===id))&&!context.judgments.some(j=>j.dimension===id));
}
export function applicabilityDraft(key:string,dimension:ScoredDimensionId,context?:ReviewContext){
 return 'applicability:'+key+':'+dimension+(context?.purpose&&context.purpose!=='undeclared'?':'+context.purpose:'');
}
function validateScope(value:unknown):Scope{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('用途与适用性说明格式无效');
 const v=value as Record<string,unknown>;
 if(typeof v.purpose!=='string'||!Object.hasOwn(PURPOSES,v.purpose)||!Array.isArray(v.judgments)||v.judgments.length>5||typeof v.updatedAt!=='string'||!Number.isFinite(Date.parse(v.updatedAt)))throw Error('用途与适用性说明字段无效');
 const seen=new Set<string>();
 const judgments=v.judgments.map(raw=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('维度适用性说明格式无效');
  const r=raw as Record<string,unknown>;
  if(!SCORED_DIMENSIONS.includes(r.dimension as ScoredDimensionId)||seen.has(String(r.dimension))||typeof r.applicability!=='string'||!Object.hasOwn(APPLICABILITY,r.applicability)||typeof r.reason!=='string'||r.reason.length>500)throw Error('维度适用性说明字段无效');
  if(r.applicability==='not_applicable'&&!r.reason.trim())throw Error('请说明为什么该判断不适用于这份用途');
  seen.add(String(r.dimension));
  return {dimension:r.dimension as ScoredDimensionId,applicability:r.applicability as Applicability,reason:r.reason};
 });
 return {purpose:v.purpose as Purpose,judgments,updatedAt:v.updatedAt};
}
export function validateReviewContext(value:unknown):ReviewContext{
 const active=validateScope(value);
 const previous=(value as ReviewContext).previous;
 if(!previous)return active;
 if(!Array.isArray(previous)||previous.length>3)throw Error('其他用途记录无效');
 const scopes=previous.map(validateScope);
 if(new Set([active,...scopes].map(s=>s.purpose)).size!==scopes.length+1)throw Error('用途重复');
 return {...active,previous:scopes};
}
export function contextMarkdown(context:ReviewContext|undefined){
 if(!context)return ['材料用途：未声明；未将既有五维标准自动视为适用。'];
 const pending=pendingDimensions(context);
 const rows=(s:Scope)=>s.judgments.map(j=>`- ${DIMENSIONS[j.dimension].labelZh}：${APPLICABILITY[j.applicability]}${j.reason?'。'+j.reason:''}`);
 return [`材料用途（人工声明）：${PURPOSES[context.purpose]}`, ...rows(context),
  ...(pending.length?['待重新确认：'+pending.map(id=>DIMENSIONS[id].labelZh).join('、')+'。暂不生成剔除后的参考均分。']:[]),
  ...(context.previous??[]).flatMap(s=>['','### 其他用途记录 · '+PURPOSES[s.purpose]+'（未计入本次）',...rows(s)]),
  '用途和适用性不改模型原分或原始均分。'];
}
