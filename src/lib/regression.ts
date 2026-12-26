import {SCORED_DIMENSIONS} from './dimensions';
import type {Review, ReviewState} from './review';
import type {ImportRecord} from './import-report';
import type {ScoredDimensionId} from './types';

export const TRANSITIONS={
 resolved:['旧问题已解决','Resolved'],
 introduced:['新出现','New dispute'],
 persists:['仍存在','Still disputed'],
 context:['仍待查','Needs context'],
 missing:['缺复核','Missing review'],
 stable:['两次均支持','Both supported'],
} as const;

export type Transition=keyof typeof TRANSITIONS;
export type Opinions=Partial<Record<ScoredDimensionId,ReviewState>>;
export function decisionChange(before:ReviewState, after:ReviewState):Transition{
 if(before==='unreviewed'||after==='unreviewed')return 'missing';
 if(before==='needs_context'||after==='needs_context')return 'context';
 if(before==='unsupported')return after==='supported'?'resolved':'persists';
 return after==='unsupported'?'introduced':'stable';
}

export function summarizeChanges(before:Opinions,after:Opinions){
 const rows=SCORED_DIMENSIONS.map(id=>{
   const a=before[id]??'unreviewed',b=after[id]??'unreviewed';
   return {id,a,b,change:decisionChange(a,b)};
 });
 const counts={resolved:0,introduced:0,persists:0,context:0,missing:0,stable:0};
 rows.forEach(r=>counts[r.change]++);
 return {rows,counts};
}

const issues={
 runs:['每侧请选择一份记录，重复运行的均分不能替代逐条复核。','Select exactly one record per side.'],
 duplicate:['同一份记录不能充当前后两次复核。','Choose two distinct records.'],
 text:['两侧原文不同。可看改稿差异，不能当作同文裁判回归。','Different source texts. Use the revision comparison below.'],
 purpose:['请先为两份记录声明相同的用途。','Declare the same brief on both records first.'],
 rubric:['两侧需要声明同一评分标准。','Both records need the same declared rubric.'],
} as const;

// Compare human support for the judge's comments, never the numeric score trend.
export function compareReviews(a:ImportRecord[],b:ImportRecord[],reviews:Review[]){
 const x=a[0],y=b[0];
 const reject=(reason:keyof typeof issues)=>({reason,explanation:issues[reason]} as const);
 if(a.length!==1||b.length!==1)return reject('runs');
 if(x.key===y.key)return reject('duplicate');
 if(x.sourceText!==y.sourceText)return reject('text');
 if(!x.reviewContext||x.reviewContext.purpose==='undeclared'||x.reviewContext.purpose!==y.reviewContext?.purpose)return reject('purpose');
 const rubric=x.conditions?.rubricId?.trim();
 if(!rubric||/^(unknown|未提供|未知|n\/a)$/i.test(rubric)||rubric!==y.conditions?.rubricId?.trim())return reject('rubric');
 const byKey=(key:string):Opinions=>Object.fromEntries(reviews.filter(r=>r.key===key).map(r=>[r.dimension,r.state]));
 return {reason:null,...summarizeChanges(byKey(x.key),byKey(y.key))};
}
