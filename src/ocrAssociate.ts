/**
 * General geometry-only label-value association from measured OCR word boxes.
 * Pure function. No image access, no model, no fixture knowledge.
 * Every association keeps page, source bounding box, OCR text and confidence.
 * Ambiguity yields no association (abstention), never a guessed value.
 */
import type {MeasuredOcrWord, MeasuredRasterBox} from './ocrSpatial.ts';
import {pensionLabelField} from './ocrLabels.ts';

export type FieldSpec={
  field:string;
  labels:readonly string[];
  /** Whole-string syntax check for a candidate value. Not a correction. */
  valuePattern:RegExp;
  critical?:boolean;
};
export type AssociationConfig={
  fields:readonly FieldSpec[];
  /** Section headings. A label inherits the nearest heading above it. */
  sections?:readonly string[];
  /** Reads wording outside the alias lists. Returns a field name, or null to abstain. */
  labelField?:(label:string)=>string|null;
};
export type Association={
  page:number;
  field:string;
  section:string|null;
  ordinal:number;
  valueText:string;
  valueBox:MeasuredRasterBox;
  confidence:number;
  labelText:string;
  labelBox:MeasuredRasterBox;
  relation:'inline'|'right'|'below'|'table-cell';
  /** True when the value text matches the field syntax and, for numeric fields, OCR
   *  confidence reaches MIN_DIGIT_CONFIDENCE. False means a spatial association
   *  exists but OCR text is not trustworthy; callers must not accept it. */
  syntaxValid:boolean;
};
export type AssociationResult={
  status:'associations'|'abstain';
  reason:string;
  associations:Association[];
  /** Labels that were found but produced no value (empty cell or ambiguity). */
  unresolved:{field:string;reason:string;labelBox:MeasuredRasterBox}[];
};

type W=MeasuredOcrWord;
type Line={words:W[];yc:number;h:number;idx:number};
type Seg={words:W[];line:number;x0:number;x1:number;y0:number;y1:number;text:string};
const MAX_WORDS=10000;
const ANCHOR_CONFIDENCE=60;
/** Digits read below this confidence are reported but not accepted. Calibrated on dev and dev2 only. */
export const MIN_DIGIT_CONFIDENCE=80;
/** Shortest label for which one misread letter is tolerated. */
const MIN_FUZZY_LABEL=12;
/** Fold OCR-confusable glyphs (I, 1, | read for l) so a label survives one such error. */
const fold=(s:string)=>s.replace(/[i1|]/g,'l').replace(/0/g,'o');
const norm=(s:string)=>fold(s.toLowerCase()).replace(/[:;,]+$/,'').replace(/[^a-z0-9\s/]/g,'').replace(/\s+/g,' ').trim();
/** The wording key used for aliases and for requested labels. */
export const labelKey=norm;
const union=(ws:W[]):MeasuredRasterBox=>({
  x0:Math.min(...ws.map(w=>w.bbox.x0)),y0:Math.min(...ws.map(w=>w.bbox.y0)),
  x1:Math.max(...ws.map(w=>w.bbox.x1)),y1:Math.max(...ws.map(w=>w.bbox.y1))
});
const hgt=(w:W)=>w.bbox.y1-w.bbox.y0;
const cy=(w:W)=>(w.bbox.y0+w.bbox.y1)/2;
const cx=(w:W)=>(w.bbox.x0+w.bbox.x1)/2;
const median=(a:number[])=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
function sameRow(a:W,b:W){
  const ov=Math.min(a.bbox.y1,b.bbox.y1)-Math.max(a.bbox.y0,b.bbox.y0);
  return ov>0&&ov>=Math.min(hgt(a),hgt(b))*0.4&&
    Math.abs(cy(a)-cy(b))<=Math.max(hgt(a),hgt(b))*0.6;
}
function validWord(w:W,iw:number,ih:number){
  const b=w?.bbox;
  return !!b&&typeof w.text==='string'&&w.text.length>0&&w.text.length<=100&&
    Number.isFinite(w.confidence)&&w.confidence>=0&&w.confidence<=100&&
    [b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)&&b.x0>=0&&b.y0>=0&&
    b.x1>b.x0&&b.y1>b.y0&&b.x1<=iw&&b.y1<=ih;
}
function clusterLines(words:readonly W[]):Line[]{
  const sorted=[...words].sort((a,b)=>a.bbox.x0-b.bbox.x0);
  const lines:W[][]=[];
  for(const w of sorted){
    let best=-1,bestGap=Infinity,bestReadable=false;
    for(let i=0;i<lines.length;i++){
      const last=lines[i][lines[i].length-1];
      // Low-confidence marks (rule remnants) must not steer the row: compare with the last readable word.
      let anchor=last,readable=false;
      for(let k=lines[i].length-1;k>=0;k--)if(lines[i][k].confidence>=ANCHOR_CONFIDENCE){anchor=lines[i][k];readable=true;break;}
      if(!sameRow(anchor,w))continue;
      const gap=w.bbox.x0-last.bbox.x1;
      // An over-wide OCR box may swallow the next word; that word still starts in its right half.
      if((gap<-hgt(w)&&w.bbox.x0<cx(last))||gap>hgt(w)*60)continue;
      // A row holding readable text wins over a row made only of marks.
      if(readable===bestReadable?gap<bestGap:readable){bestGap=gap;best=i;bestReadable=readable;}
    }
    if(best>=0)lines[best].push(w);else lines.push([w]);
  }
  return lines.map(ws=>({words:ws.sort((a,b)=>a.bbox.x0-b.bbox.x0),
    yc:ws.reduce((s,w)=>s+cy(w),0)/ws.length,h:median(ws.map(hgt)),idx:0}))
    .sort((a,b)=>a.yc-b.yc).map((l,i)=>({...l,idx:i}));
}
function segments(lines:Line[]):Seg[]{
  const out:Seg[]=[];
  for(const line of lines){
    let cur:W[]=[];
    const flush=()=>{if(cur.length){const b=union(cur);
      out.push({words:cur,line:line.idx,x0:b.x0,x1:b.x1,y0:b.y0,y1:b.y1,
        text:cur.map(w=>w.text).join(' ')});cur=[];}};
    // Adjacent table columns can sit about one text height apart. A gap that is at least
    // 3 times the usual word gap of the line, and at least 0.8 text heights, ends a segment.
    const gaps=line.words.slice(1).map((w,i)=>w.bbox.x0-line.words[i].bbox.x1);
    const usual=median(gaps.filter(g=>g>=0&&g<line.h*0.5))||line.h*0.3;
    for(const w of line.words){
      const gap=cur.length?w.bbox.x0-cur[cur.length-1].bbox.x1:0;
      if(cur.length&&(gap>line.h*1.0||(gap>=line.h*0.8&&gap>=usual*3)))flush();
      cur.push(w);
    }
    flush();
  }
  return out;
}
type LabelHit={seg:Seg;spec:FieldSpec;labelWords:W[];rest:W[];labelText:string};
const wording=(ws:W[])=>ws.map(w=>w.text).join(' ');
/** The field named by exactly these words: an alias first, then the grammar. */
function labelSpec(labelWords:W[],config:AssociationConfig):FieldSpec|undefined{
  const labelText=wording(labelWords),text=norm(labelText);
  const alias=config.fields.find(spec=>spec.labels.some(a=>norm(a)===text));
  // A colon closes a label, so grammar wording never reaches past one.
  if(alias||labelWords.slice(0,-1).some(w=>w.text.endsWith(':')))return alias;
  const field=config.labelField?.(labelText);
  return field?config.fields.find(f=>f.field===field):undefined;
}
function matchLabel(seg:Seg,config:AssociationConfig):LabelHit|null{
  for(let n=seg.words.length;n>=1;n--){
    const labelWords=seg.words.slice(0,n),rest=seg.words.slice(n),spec=labelSpec(labelWords,config);
    // Inside running text, grammar wording is a label only when a value follows it.
    if(spec&&(!rest.length||spec.labels.some(a=>norm(a)===norm(wording(labelWords)))||
      /^[$0-9]/.test(rest[0].text)||spec.valuePattern.test(wording(rest))))
      return {seg,spec,labelWords,rest,labelText:wording(labelWords)};
  }
  return matchMisreadLabel(seg,config.fields);
}
/** Adjacent column headers can touch. Returns the labels that make up the whole run,
 *  or null when it is one label, does not parse, or parses in more than one way. */
function splitHeaderRun(words:W[],config:AssociationConfig):W[][]|null{
  const known=(ws:W[])=>!!labelSpec(ws,config)||
    matchMisreadLabel({words:ws} as Seg,config.fields)?.rest.length===0;
  const memo=new Map<number,W[][][]>();
  const parses=(from:number):W[][][]=>{
    if(from===words.length)return [[]];
    let out=memo.get(from);
    if(out)return out;
    memo.set(from,out=[]);
    if(known(words.slice(from))){out.push([words.slice(from)]);return out;}
    for(let to=words.length-1;to>from&&out.length<2;to--){
      const head=words.slice(from,to);
      if(known(head))for(const tail of parses(to))out.push([head,...tail]);
    }
    return out;
  };
  const all=parses(0);
  return all.length===1&&all[0].length>1?all[0]:null;
}
const oneLetterOff=(a:string,b:string)=>{
  if(a.length!==b.length)return false;
  let diff=0;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i]){if(!/[a-z]/.test(a[i])||!/[a-z]/.test(b[i]))return false;diff++;}
  return diff===1;
};
/** Long labels survive one misread letter, only when a single field can be meant. */
function matchMisreadLabel(seg:Seg,specs:readonly FieldSpec[]):LabelHit|null{
  for(let n=seg.words.length;n>=1;n--){
    const labelWords=seg.words.slice(0,n),labelText=labelWords.map(w=>w.text).join(' '),text=norm(labelText);
    if(text.length<MIN_FUZZY_LABEL)continue;
    const near=specs.filter(spec=>spec.labels.some(alias=>oneLetterOff(norm(alias),text)));
    if(near.length===1)return {seg,spec:near[0],labelWords,rest:seg.words.slice(n),labelText};
    if(near.length)return null;
  }
  return null;
}
/** True when the text is exactly one listed label alias of 3 or more characters. */
export function aliasField(text:string,config:AssociationConfig):string|null{
  const t=norm(text);
  return t.length<3?null:config.fields.find(f=>f.labels.some(a=>norm(a)===t))?.field??null;
}
const outBoxOf=(ws:W[]):MeasuredRasterBox=>union(ws.map(w=>(w as any).o??w));
function valueFrom(ws:W[],spec:FieldSpec){
  if(!ws.length)return null;
  // A numeric field cannot be filled by a purely alphabetic cell (likely an unread label).
  const numeric=/\\d/.test(spec.valuePattern.source);
  if(numeric&&!ws.some(w=>/[0-9$]/.test(w.text)))return null;
  // OCR may split a thousands-grouped number after its comma. Rejoin only that case.
  const text=ws.reduce((acc,w,i)=>i===0?w.text:
    acc+(/,$/.test(acc)&&/^\d/.test(w.text)?'':' ')+w.text,'');
  const conf=Math.min(...ws.map(w=>w.confidence));
  return {text,box:outBoxOf(ws),conf,valid:spec.valuePattern.test(text)&&(!numeric||conf>=MIN_DIGIT_CONFIDENCE)};
}
const overlapX=(a:{x0:number;x1:number},b:{x0:number;x1:number})=>
  Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0);

/**
 * Estimate page skew as a slope (dy/dx) from word centers. A shear that makes
 * text rows horizontal maximizes the sharpness of the row histogram.
 * Returns 0 unless the improvement is clear. Geometry only.
 */
export function estimateSkewSlope(words:readonly W[]):number{
  if(words.length<12)return 0;
  const bin=Math.max(3,median(words.map(hgt))*0.5);
  const score=(m:number)=>{
    const counts=new Map<number,number>();
    for(const w of words){const y=cy(w)-m*cx(w);const k=Math.floor(y/bin);counts.set(k,(counts.get(k)??0)+1);}
    let s=0;for(const v of counts.values())s+=v*v;return s;
  };
  const base=score(0);let best=0,bestScore=base;
  for(let m=-0.06;m<=0.0601;m+=0.002){const sc=score(m);if(sc>bestScore){bestScore=sc;best=m;}}
  return bestScore>base*1.08&&Math.abs(best)>=0.008?best:0;
}
type SW=W&{o:W};
export function associateLabelValues(args:{
  page:number;imageWidth:number;imageHeight:number;
  words:readonly MeasuredOcrWord[];config:AssociationConfig;
  /** When non-empty, only labels worded as one of these strings return anything. No
   *  synonym, grammar or misread tolerance applies. Geometry still uses the full config,
   *  so other labels keep owning their cells. */
  requestedLabels?:readonly string[];
}):AssociationResult{
  const {page,imageWidth:iw,imageHeight:ih,words,config}=args;
  const requested=args.requestedLabels?.length?new Set(args.requestedLabels.map(norm).filter(Boolean)):null;
  const wanted=(h:LabelHit)=>!requested||requested.has(norm(h.labelText));
  // Unrequested columns count their rows apart, so they never shift a requested ordinal.
  const ordinalName=(h:LabelHit)=>wanted(h)?h.spec.field:h.spec.field+'|unrequested';
  const none=(reason:string):AssociationResult=>({status:'abstain',reason,associations:[],unresolved:[]});
  if(!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(iw)||!Number.isSafeInteger(ih)||
     iw<1||ih<1||iw>8000||ih>8000||!Array.isArray(words)||words.length>MAX_WORDS)
    return none('invalid-source-geometry');
  if(words.some(w=>!validWord(w,iw,ih)))return none('untrusted-word-box');
  // Drop OCR noise: punctuation-only tokens and specks far smaller than body text.
  const bodyH=median(words.map(hgt));
  const kept0=words.filter(w=>/[A-Za-z0-9$]/.test(w.text)&&hgt(w)>=bodyH*0.4);
  // Deskew by shearing word centers; every output box is the ORIGINAL measured box.
  const slope=estimateSkewSlope(kept0);
  const kept:SW[]=kept0.map(w=>{
    const d=-slope*cx(w);
    return {...w,bbox:{x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0+d,y1:w.bbox.y1+d},o:w};
  });
  const outBox=(ws:W[]):MeasuredRasterBox=>union(ws.map(w=>(w as SW).o));
  const lines=clusterLines(kept);
  const segs=segments(lines);
  const hits:LabelHit[]=[];
  const labelSegs=new Set<Seg>();
  const subseg=(ws:W[],line:number):Seg=>{const b=union(ws);
    return {words:ws,line,x0:b.x0,x1:b.x1,y0:b.y0,y1:b.y1,text:ws.map(w=>w.text).join(' ')};};
  const expanded:Seg[]=[];
  for(const s of segs){
    const parts=splitHeaderRun(s.words,config);
    if(parts)expanded.push(...parts.map(ws=>subseg(ws,s.line)));else expanded.push(s);
  }
  segs.length=0;segs.push(...expanded);
  for(const s of segs){const h=matchLabel(s,config);if(h){hits.push(h);labelSegs.add(s);}}
  const sectionHeads=(config.sections??[]).flatMap(name=>
    segs.filter(s=>norm(s.text).replace(/ /g,'')===norm(name).replace(/ /g,'')).map(s=>({name,seg:s})));
  const sectionOf=(box:{x0:number;x1:number;y0:number}):string|null=>{
    let best:{name:string;dy:number}|null=null;
    for(const h of sectionHeads){
      const dy=box.y0-h.seg.y1;
      if(dy<0)continue;
      if(!best||dy<best.dy)best={name:h.name,dy};
    }
    return best?.name??null;
  };
  const associations:Association[]=[];
  const unresolved:AssociationResult['unresolved']=[];
  const consumed=new Set<W>();
  // Header lines: a line holding two or more label segments is a column header.
  const byLine=new Map<number,LabelHit[]>();
  for(const h of hits){const a=byLine.get(h.seg.line)??[];a.push(h);byLine.set(h.seg.line,a);}
  const headerLines=[...byLine.entries()].filter(([li,hs])=>hs.length>=2&&hs.every(h=>h.rest.length===0)&&
    segs.filter(s=>s.line===li&&!labelSegs.has(s)).every(s=>
      // Unread header text (OCR garbage) is tolerated; real data values are not.
      !config.fields.some(f=>f.valuePattern.test(s.text))))
    .map(([i])=>i).sort((a,b)=>a-b);
  const handled=new Set<LabelHit>();
  for(const li of headerLines){
    // A readable header with unknown wording still owns its column: its cells must not
    // spill into a neighbouring known column. It yields no association (spec null).
    const unknown=segs.filter(s=>s.line===li&&!labelSegs.has(s)&&/[A-Za-z]{3}/.test(s.text)&&
      s.words.every(w=>w.confidence>=ANCHOR_CONFIDENCE)).map(seg=>({seg,spec:null}));
    const known=byLine.get(li)!;
    const headers=[...known,...unknown].sort((a,b)=>a.seg.x0-b.seg.x0);
    const lineH=lines[li].h;
    // Next header line or section heading bounds this block.
    const nextHeader=headerLines.find(x=>x>li)??lines.length;
    const nextSection=sectionHeads.map(h=>h.seg.line).filter(x=>x>li).sort((a,b)=>a-b)[0]??lines.length;
    const limit=Math.min(nextHeader,nextSection);
    let ordinalByField=new Map<string,number>();
    let lastY=lines[li].yc;
    const rowYs:number[]=[];
    for(let r=li+1;r<limit;r++){
      const line=lines[r];
      if(line.yc-lastY>lineH*6)break;
      // A line holding any label segment ends the block.
      if(segs.some(s=>s.line===r&&labelSegs.has(s)))break;
      const cells=new Map<number,W[]>();
      let ambiguous=false;
      const window=Math.max(lineH*2.5,40);
      let prev:{w:W;col:number}|null=null;
      for(const w of line.words){
        // A word far from every header column is not a table cell (stray mark), unless it
        // completes a thousands-grouped number split after its comma ("100," "000").
        if(!headers.some(h=>Math.max(h.seg.x0-w.bbox.x1,w.bbox.x0-h.seg.x1,0)<=window)){
          if(prev&&/,$/.test(prev.w.text)&&/^\d{3}/.test(w.text)&&w.bbox.x0-prev.w.bbox.x1<=lineH){
            cells.get(prev.col)!.push(w);prev={w,col:prev.col};
          }
          continue;
        }
        let bi=-1,bo=0;
        headers.forEach((h,i)=>{const o=overlapX(w.bbox,h.seg);if(o>bo){bo=o;bi=i;}});
        if(bi<0){
          // No overlap: use nearest header edge distance, require clear winner.
          const d=headers.map(h=>Math.max(h.seg.x0-w.bbox.x1,w.bbox.x0-h.seg.x1,0));
          const order=d.map((v,i)=>[v,i] as const).sort((a,b)=>a[0]-b[0]);
          if(order.length>1&&order[1][0]<order[0][0]*1.5+lineH*0.5)ambiguous=true;
          bi=order[0][1];
        }
        const a=cells.get(bi)??[];a.push(w);cells.set(bi,a);prev={w,col:bi};
      }
      if(ambiguous&&cells.size===0)continue;
      // A row exists only if at least one cell holds text of the right syntax.
      const rowReal=headers.some((h,i)=>{
        const t=(cells.get(i)??[]).sort((a,b)=>a.bbox.x0-b.bbox.x0);
        return !!h.spec&&t.length>0&&h.spec.valuePattern.test(t.map(w=>w.text).join(' '));
      });
      if(!rowReal){
        // A row whose known cells are all blank still shows a value under an unread or
        // unknown header. It keeps its ordinal, so later rows do not move up. No value.
        const filled=headers.some((h,i)=>!h.spec&&(cells.get(i)??[]).some(w=>
          w.confidence>=ANCHOR_CONFIDENCE&&config.fields.some(f=>f.valuePattern.test(w.text))));
        if(filled){
          // Ordinals follow the vertical pitch of the rows read so far. A line closer to
          // the last row than half a pitch is a skew fragment of it, not a row.
          const gaps=rowYs.slice(1).map((y,i)=>y-rowYs[i]).sort((a,b)=>a-b);
          const pitch=gaps.length?gaps[Math.floor(gaps.length/2)]:0;
          const steps=pitch>0?Math.round((line.yc-lastY)/pitch):1;
          if(steps>=1){
            lastY=line.yc;rowYs.push(line.yc);
            for(const h of known)ordinalByField.set(ordinalName(h),(ordinalByField.get(ordinalName(h))??0)+1);
          }
        }
        continue;
      }
      lastY=line.yc;rowYs.push(line.yc);
      headers.forEach((h,i)=>{
        if(!h.spec)return;
        const spec=h.spec;
        const ws=(cells.get(i)??[]).sort((a,b)=>a.bbox.x0-b.bbox.x0);
        const hit=h as LabelHit,name=ordinalName(hit);
        const ordinal=ordinalByField.get(name)??0;
        ordinalByField.set(name,ordinal+1);
        const v=valueFrom(ws,spec);
        if(!v)return;
        ws.forEach(w=>consumed.add(w));
        if(!wanted(hit))return;
        associations.push({page,field:spec.field,section:sectionOf(h.seg),ordinal,
          valueText:v.text,valueBox:v.box,confidence:v.conf,labelText:h.labelText,
          labelBox:outBox(h.labelWords),relation:'table-cell',syntaxValid:v.valid});
      });
    }
    known.forEach(h=>handled.add(h));
  }
  // Key-value mode for labels that are not column headers.
  const ordinalKV=new Map<string,number>();
  const kvHits=hits.filter(h=>!handled.has(h)).sort((a,b)=>
    a.seg.line-b.seg.line||a.seg.x0-b.seg.x0);
  for(const h of kvHits){
    const spec=h.spec,labelBox=outBox(h.labelWords);
    const key=ordinalName(h)+'|'+(sectionOf(h.seg)??'');
    const ordinal=ordinalKV.get(key)??0;ordinalKV.set(key,ordinal+1);
    let relation:Association['relation']|null=null,cand:W[]=[];
    if(h.rest.length){relation='inline';cand=h.rest;}
    else{
      const right=segs.filter(s=>s.line===h.seg.line&&s.x0>=h.seg.x1&&!labelSegs.has(s))
        .sort((a,b)=>a.x0-b.x0);
      const nextLabelRight=segs.filter(s=>s.line===h.seg.line&&s.x0>=h.seg.x1&&labelSegs.has(s))
        .sort((a,b)=>a.x0-b.x0)[0];
      // A short unreadable mark in the gap must not hide a much longer run behind it.
      const near=right.filter(s=>!nextLabelRight||s.x0<nextLabelRight.x0);
      const r0=near.find((s,i)=>s.words.some(w=>w.confidence>=ANCHOR_CONFIDENCE)||spec.valuePattern.test(s.text)||
        !near.slice(i+1).some(t=>t.text.length>=s.text.length*2));
      if(r0){relation='right';cand=r0.words;}
    }
    if(!relation){
      const lineH=lines[h.seg.line].h;
      const below=segs.filter(s=>s.line>h.seg.line&&!labelSegs.has(s)&&
        s.y0-h.seg.y1<=lineH*3&&
        overlapX(s,h.seg)>=Math.min(s.x1-s.x0,h.seg.x1-h.seg.x0)*0.3)
        .sort((a,b)=>a.y0-b.y0)[0];
      const blocker=segs.find(s=>below&&s.line>h.seg.line&&s.line<=below.line&&
        labelSegs.has(s)&&overlapX(s,h.seg)>0);
      if(below&&!blocker){relation='below';cand=below.words;}
    }
    const v=relation?valueFrom(cand,spec):null;
    // Text that runs on after the words of a requested label belongs to a longer,
    // unrequested wording ("... Verification 01/02/2000"), unless it is the value itself.
    if(requested&&(!wanted(h)||(h.rest.length&&!/^[$0-9]/.test(h.rest[0].text)&&
      !spec.valuePattern.test(wording(h.rest)))))continue;
    if(!v||!relation){
      unresolved.push({field:spec.field,reason:'no-value-found',labelBox});
      continue;
    }
    cand.forEach(w=>consumed.add(w));
    associations.push({page,field:spec.field,section:sectionOf(h.seg),ordinal,
      valueText:v.text,valueBox:v.box,confidence:v.conf,labelText:h.labelText,labelBox,relation,syntaxValid:v.valid});
  }
  return {status:associations.length?'associations':'abstain',
    reason:associations.length?'observed-ocr-word-geometry-not-verified':
      requested?'no-requested-label-value':'no-valid-label-value-pairs',
    associations,unresolved};
}

/** Every wording of a label built from its slots; an empty option drops the slot. */
const phrases=(...slots:string[][])=>slots.reduce((acc,opts)=>
  acc.flatMap(a=>opts.map(o=>a&&o?a+' '+o:a||o)),['']);
/* Pension wording model. A qualifier that changes the meaning (Spouse, Beneficiary,
 * Normal/Early Retirement Date, Termination, Annual, Vesting, Rehire) is deliberately
 * absent, so such labels abstain. */
const PERSON=['','Participant','Member','Employee'];
const BIRTH=['Date of Birth','Birth Date','Birthdate','DOB'];
const HIRED=['Hire Date','Date of Hire','Date Hired','Employment Date','Date of Employment'];
const PAYABLE=['Benefit','Pension','Annuity'];
const ACCRUAL=['Credited','Benefit','Pensionable'];
/** Wordings that name one requested field. Deliberately narrower than the dictionary
 *  below: another wording is added only by decision, never because it shares a field. */
export const REQUEST_ALIASES:readonly (readonly string[])[]=[['Date of Birth','DOB']];
/** Default pension field dictionary. Patterns check syntax only. */
export const PENSION_FIELDS:AssociationConfig={
  sections:['Single Life Annuity','Joint and Survivor Annuity','Accrued Benefit','Lump Sum Option','Projection'],
  labelField:pensionLabelField,
  fields:[
    {field:'participant_id',labels:phrases(['Participant','Member','Employee'],['ID','No.','Number']),valuePattern:/^PN\d{6}$/,critical:true},
    {field:'date_of_birth',labels:phrases(PERSON,BIRTH),valuePattern:/^\d{2}\/\d{2}\/\d{4}$/,critical:true},
    {field:'retirement_date',labels:['Retirement Date','Ret. Date','Date of Retirement','Commencement Date',
      ...phrases([...PAYABLE,'Retirement'],['Start','Starting','Commencement'],['Date'])],valuePattern:/^\d{2}\/\d{2}\/\d{4}$/,critical:true},
    {field:'monthly_benefit',labels:[...phrases(['Monthly'],[...PAYABLE,'Payment','Amount']),
      ...phrases(['Monthly'],PAYABLE,['Amount','Payment']),'Benefit Amount','Pension Amount'],
      valuePattern:/^\$\d{1,3}(,\d{3})*\.\d{2}$/,critical:true},
    {field:'hire_date',labels:phrases(['','Original'],HIRED),valuePattern:/^\d{2}\/\d{2}\/\d{4}$/},
    {field:'service_years',labels:['Service Years','Years of Service',...phrases(ACCRUAL,['Service']),
      ...phrases(['Years of'],ACCRUAL,['Service'])],valuePattern:/^\d{1,2}\.\d$/},
    {field:'normal_retirement_age',labels:['NRA','NR Age',...phrases(['Normal'],['Retirement','Ret.','Pension'],['Age'])],valuePattern:/^\d{2}$/},
    {field:'status',labels:phrases([...PERSON,'Plan','Employment'],['Status']),valuePattern:/^(Active|Retired|Vested|Beneficiary)$/},
    {field:'age',labels:['Age'],valuePattern:/^\d{2}$/},
    {field:'qx',labels:['qx'],valuePattern:/^\d\.\d{5}$/},
    {field:'lx',labels:['lx'],valuePattern:/^\d{1,3}(,\d{3})*$/},
    {field:'dx',labels:['dx'],valuePattern:/^\d{1,3}(,\d{3})*$/},
    {field:'ex',labels:['ex'],valuePattern:/^\d{1,2}\.\d{2}$/}
  ]
};
