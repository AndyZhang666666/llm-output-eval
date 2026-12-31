"use client";

import ArchiveLink from "@/components/ArchiveLink";
import {useEffect,useRef,useState} from 'react';
import {downloadText} from '@/lib/review';
import diary from '@/data/g18.json';

const hypotheses=[
 ['换了评测模型','三次记录里的模型名称相同。再看它每次把材料当成了什么。'],
 ['对材料类型的判断变了','第二次把这段文字看成活动清单，另外两次都按时间线评价。'],
 ['原文漏了一段','三次使用同一篇日记。检查第二次的评语，它没有指出哪一段丢失了。'],
];
const policies=[
 ['按多数取 4 分','保留多数意见很快，但会掩盖一次材料类型争议。下一步单独跟踪此类分歧，避免只看平均分。'],
 ['按非叙事统一给 1 分','能拦下说明书，也可能误伤按时间记事的日记。先用说明书、日记和真实短篇分别检验误拒。'],
 ['先请人确认用途','把材料类型与质量评分分开。明确是故事再评五维，其他用途另选标准。额外人工成本也要记录。'],
];
const source='https://github.com/AndyZhang666666/llm-output-eval/blob/main/validation/results/consistency.json#L4074-L4296';
const rule='为拦住说明书这类输入，评测规则要求非叙事输入五维都给 1 分。第二次五维全是 1，与触发这条规则一致。单条记录不能证明总体准确率。';

export function DiaryJudge(){
  const panel=useRef<HTMLDetailsElement>(null);
  const [guess,setGuess]=useState(-1),[run,setRun]=useState(1),[choice,setChoice]=useState(-1);
  const current=diary.runs[run];
  useEffect(()=>{
    function reveal(){
      const node=panel.current;
      if(location.hash!=='#diary-judge'||!node)return;
      node.open=true;
      requestAnimationFrame(()=>{
        node.querySelector('summary')?.focus({preventScroll:true});
        node.scrollIntoView({block:'start',behavior:'instant'});
      });
    }
    reveal();window.addEventListener('hashchange',reveal);
    return ()=>window.removeEventListener('hashchange',reveal);
  },[]);
  function exportCase(){
    const memo=['# G18 · 日记的剧情连贯性','历史回放 · '+current.model,diary.text,'我的猜测 · '+hypotheses[guess][0],
      ...diary.runs.map((r,i)=>'## 第 '+(i+1)+' 次 · '+r.score+'/5\n\n'+r.comment+'\n\n引文 · '+(r.evidence.join(' / ')||'无')),
      rule,'## 我的处理选择',policies[choice][0],'待验证的影响 · '+policies[choice][1],source].join('\n\n');
    downloadText(memo,'g18-裁判复盘.md');
  }
  return <details className="diary" ref={panel} id="diary-judge">
    <summary><span>G18　/　裁判复盘</span>同一篇日记，为什么第二次只给了 1 分？</summary>
    <div className="diary-columns">
      <div>
        <small>剧情连贯性　/　历史回放 · 未重新评分</small>
        <blockquote>{diary.text.split(/(?<=。)/).map((s,i)=>guess>=0&&current.evidence.includes(s)?<mark key={i}>{s}</mark>:s)}</blockquote>
        <div className="diary-runs">
          {diary.runs.map((r,i)=><button key={i} disabled={guess<0} type="button" aria-pressed={guess>=0&&i===run} onClick={()=>setRun(i)}>
            第 {i+1} 次 <b>{r.score}<small> / 5</small></b>
          </button>)}
        </div>
        {guess>=0&&<div className="diary-observation" aria-live="polite">
          <small>记录 {run+1}　/　{current.model}　·　{current.evidence.length?current.evidence.length+' 句引文已标出':'本次未附引文'}</small>
          <p>{current.comment}</p>
          <small>人设 / 连贯 / 节奏 / 对白 / 结构　{current.scores.join(' · ')}</small>
          {run===1&&<p>释义　缺少因果链，各项日常活动彼此独立。</p>}
        </div>}
      </div>
      <div>
        <h3>先猜一次，哪里变了？</h3>
        <div className="diary-options">{hypotheses.map(([answer],i)=><button key={i} aria-pressed={guess===i} onClick={()=>{setGuess(i);setRun(1);setChoice(-1);}}>{answer}</button>)}</div>
        <div aria-live="polite">{guess<0?<p>猜完即可切换三次运行，对照评语和引文。这里的选择不改变工作台里的复核。</p>:<>
          <p>{hypotheses[guess][1]}</p><p>{rule}</p>
          <h3>如果由你定规则，下次怎么处理？</h3>
          <div className="diary-options">{policies.map(([answer],i)=><button key={i} aria-pressed={choice===i} onClick={()=>setChoice(i)}>{answer}</button>)}</div>
          {choice>=0&&<><p>{policies[choice][1]}</p><button className="diary-export" onClick={exportCase}>下载我的复盘 ↓</button></>}
          <button className="diary-again" onClick={()=>{setGuess(-1);setChoice(-1);}}>重试</button>
        </>}</div>
        <a href={source} target="_blank" rel="noopener">查看三次原始记录 ↗</a>　<ArchiveLink/>
      </div>
    </div>
  </details>;
}
