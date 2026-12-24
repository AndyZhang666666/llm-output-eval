"use client";
import { useState } from "react";
import type { MatchList } from "@/lib/evidence";

export function CitationPicker({matches,source,anchor,onPick,disabled}:{
  matches:MatchList;
  source:string;
  anchor?:number;
  onPick:(offset?:number)=>void;
  disabled:boolean;
}) {
  const selected=matches.resolve(anchor);
  const [page,setPage]=useState(()=>Math.floor((selected?.index??0)/3));
  if(!matches.count)return <p className="review-empty">{matches.status()}。原始引文保留，请人工核查。</p>;
  if(matches.count===1)return null;
  const first=page*3;
  return <section className="citation-picker" aria-label="分辨相同引文">
    <p role="status">{selected?matches.status(anchor):'这句话出现了 '+matches.count+' 次。评语说的是哪一处？'}</p>
    {Array.from({length:Math.min(3,matches.count-first)},(_,n)=>{
      const i=first+n,{start,end}=matches.at(i);
      const from=Math.max(0,start-40,source.lastIndexOf('\n',start-1)+1);
      const next=source.indexOf('\n',end);
      const to=Math.min(end+40,next===-1?source.length:next);
      return <button type="button" key={i} aria-pressed={selected?.index===i} disabled={disabled}
        onClick={()=>onPick(start)}>
        <b>{selected?.index===i?'已选 · ':''}第 {i+1} 处</b>
        <span>{from&&source[from-1]!=='\n'?'…':''}{source.slice(from,start)}
          <mark>{source.slice(start,end)}</mark>{source.slice(end,to)}{to<source.length&&source[to]!=='\n'?'…':''}</span>
      </button>;
    })}
    <div>
      {page>0&&<button type="button" onClick={()=>setPage(page-1)}>← 上三处</button>}
      {first+3<matches.count&&<button type="button" onClick={()=>setPage(page+1)}>下三处 →</button>}
      {selected?<button type="button" onClick={()=>onPick()} disabled={disabled}>取消定位，留待核对</button>:<small>拿不准可暂不选择，引文会标为待选。</small>}
    </div>
  </section>;
}
