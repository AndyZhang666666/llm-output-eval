(() => {
  'use strict';
  const A=window.EVAL_ARCHIVE;
  const source='https://github.com/AndyZhang666666/llm-output-eval/blob/'+A.ref+'/validation/results/consistency.json';
  const root='https://andyzhang666666.github.io/llm-output-eval/';
  const el=id=>document.getElementById(id);
  const str=(id,t)=>{el(id).textContent=t};
  const all=sel=>Array.from(document.querySelectorAll(sel));
  const press=(node,value)=>node.setAttribute('aria-pressed',String(value));
  const labels=[
    ['人设','Character'],['连贯性','Coherence'],['节奏','Pacing'],['对白','Dialogue'],['结构','Structure']
  ];
  const args=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
  const opt=k=>hash.get(k)||args.get(k);
  let en=opt('lang')==='en',id=opt('id')?.toLowerCase(),dim=A.fields.indexOf(opt('metric'));
  if(dim<0)dim=1;
  if(!A.rows.some(q=>q.id===id))id='g18';
  let run=['1','2','3'].includes(opt('run'))?Number(opt('run'))-1:1;
  const t=(zh,english)=>en?english:zh;
  const seq=row=>row.reviews.map(x=>x[dim].score);
  const spread=v=>Math.max(...v)-Math.min(...v);
  const scoreTitle=()=>t(...labels[dim]);
  const current=()=>A.rows.find(q=>q.id===id);
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function remember(){
    const value=new URLSearchParams({id,metric:A.fields[dim],run:run+1,lang:en?'en':'zh'});
    if(location.protocol==='https:'||location.protocol==='http:')history.replaceState(null,'','?'+value);
  }
  function button(parent,text,handler){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.onclick=handler;
    parent.append(b);return b;
  }
  function chart(scores,small){
    const w=small?66:500,h=small?34:238;
    const x=k=>small?8+k*25:52+k*198;
    const y=n=>small?30-(n-1)*6.3:192-(n-1)*39;
    const points=scores.map((n,k)=>x(k)+','+y(n));
    const color=small?'currentColor':'var(--red)';
    const grid=small?'':[1,2,3,4,5].map(v=>'<path d="M21 '+y(v)+' H490" stroke="var(--line)" stroke-width=".8" stroke-dasharray="2 5"/><text x="2" y="'+(y(v)+4)+'" font-size="13" fill="var(--muted)">'+v+'</text>').join('');
    let layers='';
    if(!small){
      for(let i=1;i<=14;i++){
        const p=scores.map((n,k)=>[x(k)+(k-1)*i*1.4+Math.sin(i*.21)*5,y(n)+2.35*i]);
        layers+='<polyline points="'+p.join(' ')+'" fill="none" stroke="var(--red)" opacity="'+(1-i*.045)+'" stroke-width="1"/>';
      }
    }
    const line='<polyline class="'+(small?'mini':'draw')+'" pathLength="1" points="'+points.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+(small?1.9:3)+'" stroke-linejoin="round"/>';
    const dots=scores.map((n,k)=>{
      const active=!small&&run===k;
      return (active?'<circle cx="'+x(k)+'" cy="'+y(n)+'" r="11" fill="var(--paper)" stroke="var(--red)" stroke-width="2"/>':'')+
        '<circle cx="'+x(k)+'" cy="'+y(n)+'" r="'+(small?2.6:5.6)+'" fill="'+(small?color:active?color:'var(--ink)')+'"/>'+
        (small?'':'<text fill="'+(active?color:'var(--ink)')+'" x="'+x(k)+'" y="'+(y(n)-14)+'" font-size="27" font-weight="700" text-anchor="middle">'+n+'</text>');
    }).join('');
    return '<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+grid+layers+line+dots+'</svg>';
  }
  function passage(text,quotes){
    const article=el('paper');
    article.replaceChildren();
    const ranges=[];
    for(const q of new Set(quotes)){
      if(!q)continue;
      let start=text.indexOf(q);
      while(start!==-1){ranges.push([start,start+q.length]);start=text.indexOf(q,start+q.length)}
    }
    ranges.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
    let end=0;
    for(const [start,stop] of ranges){
      if(start<end)continue;
      article.append(text.slice(end,start));
      const mark=document.createElement('mark');
      mark.textContent=text.slice(start,stop);article.append(mark);
      end=stop;
    }
    article.append(text?text.slice(end):t('这份测试材料留空，用来检查空输入。','Blank input used as a control.'));
    article.scrollTop=0;
    const hits=all('#paper mark');
    const btn=el('locate');
    btn.hidden=!hits.length;
    let active=0;
    function locate(){
      const mark=hits[active];
      hits.forEach(m=>m.classList.toggle('current',m===mark));
      article.scrollTop+=mark.getBoundingClientRect().top-article.getBoundingClientRect().top-14;
      btn.textContent=hits.length===1?t('定位原句','Locate quote'):t('下一处','Next')+' · '+(active+1)+' / '+hits.length;
    }
    if(hits.length)locate();
    btn.onclick=()=>{active=(active+1)%hits.length;locate()};
    str('quoteCount',!hits.length?t('原文 · 本次未附引文','Original · no quotation supplied'):
      t('原文 · '+quotes.length+' 条引文，'+hits.length+' 处匹配','Text · '+quotes.length+' quoted / '+hits.length+' matched'));
  }
  function showRun(){
    const q=current(),part=q.reviews[run][dim];
    const diary=id==='g18'&&dim===1;
    const score=seq(q);
    str('axis',scoreTitle()+'  /  '+t('满分 5 分','Out of 5'));
    str('gap',t('最大分差 ','Range ')+spread(score));
    el('plot').innerHTML=chart(score,false);
    all('#runs button').forEach((b,i)=>{
      b.innerHTML=t('第 '+(i+1)+' 次','Run 0'+(i+1))+' &nbsp;<b>'+score[i]+'/5</b>';
      press(b,i===run);
    });
    str('runLabel',t('历史评语','Saved comment')+'  /  0'+(run+1));
    str('comment',part.comment);
    el('comment').lang=/[\u4e00-\u9fff]/.test(part.comment)?'zh-CN':'en';
    str('gloss',diary?t([
      '按时间线读，事件之间没有明显矛盾。','这次读成了活动清单，五个维度全给了 1 分。','又按故事读，认可时间顺序，但觉得缺少戏剧目的。'
    ][run],[
      'Reading the diary as a timeline, the judge found no clear contradiction.',
      'A list of activities this time. All five scores dropped to 1.',
      'The timeline held up again, though the judge wanted a stronger dramatic purpose.'
    ][run]):'');
    el('gloss').hidden=!diary;
    el('paper').lang='zh-CN';
    el('paper').setAttribute('aria-label',t('原文','Chinese source text'));
    passage(q.text,part.evidence);
    remember();
  }
  function top(){
    const q=current(),gap=spread(seq(q));
    const diary=id==='g18'&&dim===1;
    const manual=id==='e03';
    const sample=id.toUpperCase();
    const title=diary?t('同一篇日记，为什么有一次只得了 1 分？','One diary. Why a 1 on the second run?'):
      manual?t('说明书也该按故事打分吗？','Should a manual be graded as fiction?'):
      t(sample+' 的三次'+scoreTitle()+'评分',sample+' · Three ratings for '+scoreTitle().toLowerCase());
    str('identifier',sample+'  /  '+t('评分复盘','SCORE REVIEW')+'    ·    '+t('历史记录','HISTORICAL'));
    str('headline',title);
    document.title=title+' · Eval Lab';
    str('question',t('点一次评分，核对模型当时怎么读这段文字。','Choose a run to compare the judge’s reasoning with the original Chinese text.'));
    all('#fields button').forEach((b,k)=>press(b,k===dim));
    el('proof').href=source+'#L'+q.line;
    str('proof',t('原始记录 ↗','Raw record ↗'));
    str('take',diary?t('平均分是 3，但三次都没打过 3 分。我会先确认作者交的是故事还是日常记录，再决定用哪套标准。','The average is 3. None of the runs gave it a 3. I’d ask whether the writer meant to submit a story before picking a rubric.'):
      manual?t('为了拦住说明书，我规定非叙事材料五项都打 1 分。在这份材料上，三次结果一致。换一篇日记试试。','I set a floor of 1 for non-stories. The rule held across all three reviews of this manual. The diary is harder to classify.'):
      gap===0?t('这项分数三次相同。再查一次引文，看看理由是否也经得起复核。','Same score each time. Read the supporting text to see whether the reasoning holds up.'):
      t('如果要靠分数决定是否退稿，先看这几次评语对同一个问题有没有分歧。','Before making a decision, check whether all three reviews are even answering the same question.'));
    str('pair',id==='g18'?t('对照说明书 E03','Compare E03 · manual'):t('回看日记 G18','Compare G18 · diary'));
    str('try',t('换你来定规则 ↗','Choose a policy ↗'));
    el('try').href=root+'?sample=e06&dimension=structure'+(en?'&lang=en':'')+'#diary-judge';
    showRun();
  }
  function gallery(){
    const counts=[0,0,0];
    all('#examples button').forEach((b,i)=>{
      const q=A.rows[i],v=seq(q),gap=spread(v);counts[Math.min(gap,2)]++;
      b.className=gap>=2?'rare':'';
      b.innerHTML=q.id.toUpperCase()+chart(v,true);
      b.title=q.id.toUpperCase()+' · '+scoreTitle()+' · '+v.join(' → ');
      b.setAttribute('aria-label',b.title);press(b,q.id===id);
    });
    str('galleryTitle',t('30 份材料的','30 texts · ')+scoreTitle());
    el('stats').innerHTML=counts.map((n,k)=>'<span><b>'+n+'</b> '+t(['三次相同','相差 1 分','相差 ≥ 2 分'][k],['stable','range 1','range ≥ 2'][k])+'</span>').join('');
  }
  function choose(next,fromGrid=false){
    id=next;run=1;
    if(!fromGrid)dim=1;
    top();gallery();
    if(el('story').getBoundingClientRect().top<-30){
      el('story').scrollIntoView({behavior:reduced()?'instant':'smooth'});
      el('runs').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
  }
  function init(){
    document.documentElement.lang=en?'en':'zh-CN';
    str('archive',t('评测档案','ARCHIVE')+' / '+A.date);
    el('work').href=root+(en?'?lang=en':'');
    str('language',en?'中文':'EN');
    el('fields').replaceChildren();el('runs').replaceChildren();el('examples').replaceChildren();
    el('fields').setAttribute('aria-label',t('评分维度','Rating dimension'));
    labels.forEach((key,k)=>button(el('fields'),t(...key),()=>{dim=k;top();gallery()}));
    [0,1,2].forEach(i=>button(el('runs'),'',()=>{run=i;showRun()}));
    A.rows.forEach(q=>button(el('examples'),'',()=>choose(q.id,true)));
    str('limit',t('红点标出最大分差至少 2 分的样本。30 份构造材料，每份评三次。仅展示保存的结果，稳定程度不能用来推断准确率。','A dot marks a range of at least 2 points. Three recorded runs per constructed sample. Stability alone cannot tell us whether a judgment was correct.'));
    str('edition',A.model+' · 30 × 3 × 5 · '+t('未重新评分','No new model call'));
    el('raw').href=source;str('raw',t('全部历史输出 ↗','All recorded outputs ↗'));
    top();gallery();
  }
  el('language').onclick=()=>{en=!en;init()};
  el('pair').onclick=()=>choose(id==='g18'?'e03':'g18');
  el('examples').addEventListener('keydown',e=>{
    const buttons=all('#examples button'),i=buttons.indexOf(e.target);
    if(i<0)return;
    const cols=getComputedStyle(el('examples')).gridTemplateColumns.split(' ').length;
    const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:cols,ArrowUp:-cols,Home:-i,End:buttons.length-1-i}[e.key];
    if(step!==undefined){e.preventDefault();buttons[Math.max(0,Math.min(i+step,buttons.length-1))].focus()}
  });
  init();
})();
