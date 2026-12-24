const PUNCT: Record<string, string> = {
  "“": '"',
  "”": '"',
  "„": '"',
  "‟": '"',
  "‘": "'",
  "’": "'",
  "‚": "'",
  "‛": "'",
  "，": ",",
  "。": ".",
  "！": "!",
  "？": "?",
  "：": ":",
  "；": ";",
  "（": "(",
  "）": ")",
  "【": "[",
  "】": "]",
  "《": "<",
  "》": ">",
  "—": "-",
  "–": "-",
  "…": "...",
};
function normalized(text: string) {
  let value = "",
    offset = 0;
  const starts: number[] = [],
    ends: number[] = [];
  for (const ch of text) {
    const v = (PUNCT[ch] ?? ch).toLowerCase();
    if (!/\s/.test(ch)) {
      for (let i = 0; i < v.length; i++) {
        value += v[i];
        starts.push(offset);
        ends.push(offset + ch.length);
      }
    }
    offset += ch.length;
  }
  return { value, starts, ends };
}

export type Span = {start:number; end:number; method:'exact'|'normalized'};

export function indexSource(source:string) {
  const s=normalized(source);
  return (quote:string) => {
    const q=normalized(quote).value;
    const starts:number[]=[];
    if(q.length>=4){
      let offset=0;
      while((offset=s.value.indexOf(q,offset))!==-1){
        starts.push(offset);
        offset+=q.length;
      }
    }
    function at(index:number):Span {
      const position=starts[index],start=s.starts[position],end=s.ends[position+q.length-1];
      return {start,end,method:source.slice(start,end)===quote?'exact':'normalized'};
    }
    function resolve(start?:number){
      const index=starts.length===1?0:start===undefined?-1:starts.findIndex(n=>s.starts[n]===start);
      return index===-1?null:{...at(index),index};
    }
    function status(start?:number){
      if(q.length<4)return '引文太短 · 需核对';
      if(!starts.length)return '未定位 · 请核对原始引用';
      const chosen=resolve(start);
      if(!chosen)return starts.length+' 处匹配 · 待选位置';
      const paragraph=source.slice(0,chosen.start).split(/\r\n?|\n/).length;
      const method=chosen.method==='exact'?'逐字':'归一';
      return (starts.length>1?'人工定位第 '+(chosen.index+1)+' / '+starts.length+' 处 · ':'')+'第 '+paragraph+' 段 · '+method+'匹配';
    }
    return {count:starts.length,at,resolve,status};
  };
}
export type MatchList=ReturnType<ReturnType<typeof indexSource>>;

// The judge only checks presence. Reviewers must explicitly resolve duplicates.
export function locateEvidence(source:string,quote:string){
  const list=indexSource(source)(quote);
  return list.count?{...list.at(0),matches:list.count}:null;
}
