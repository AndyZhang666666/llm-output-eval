import {SCORED_DIMENSIONS} from './dimensions';
import {applicabilityDraft,type ReviewContext} from './review-context';
import type {ReviewState} from './review';
import {readTabDraft} from './tab-drafts';

// A portfolio click can carry only a tentative label for one published review.
// Never hydrate record IDs, human scores, notes or model outputs from the URL.
export function previewReview(query:string):ReviewState|undefined {
  const p=new URLSearchParams(query);
  const single=(key:string)=>p.getAll(key).length===1?p.get(key):null;
  if(single('sample')!=='e06'||single('dimension')!=='structure'||
     (p.has('v')&&single('v')!=='1'))return;
  const value=single('viewpoint');
  if(value==='supported'||value==='unsupported'||value==='needs_context')return value;
}

export function unfinishedExplanation(key:string,context?:ReviewContext) {
  for(const dimension of SCORED_DIMENSIONS){
    const saved=context?.judgments.find(j=>j.dimension===dimension);
    const initial={applicability:saved?.applicability??'needs_context',reason:saved?.reason??''};
    const draft=readTabDraft(applicabilityDraft(key,dimension,context),initial).value;
    if(draft.applicability!==initial.applicability||draft.reason!==initial.reason)
      return {dimension,kind:'reason'} as const;
    const action=readTabDraft('action-editor:'+key+':'+dimension,{text:'',kind:'comment_check'}).value;
    if(action.text.trim())return {dimension,kind:'action'} as const;
  }
}
