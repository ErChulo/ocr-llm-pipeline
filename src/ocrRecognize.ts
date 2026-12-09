/**
 * OCR orchestration for label-value association with measured orientation
 * and resolution selection. Original page coordinates are preserved: every
 * box returned is expressed in the pixel frame of the ORIGINAL input image.
 * Decode, encode, rotate and scale are injected, so the same logic runs in
 * the browser (canvas) and in the Node test harness.
 */
import {associateLabelValues,aliasField,MIN_DIGIT_CONFIDENCE,type Association,type AssociationConfig} from './ocrAssociate.ts';
import {reorientedBoxToOriginalPixels,type RasterQuarterTurn} from './ocrGeometryRotation.ts';
import type {MeasuredOcrWord,MeasuredRasterBox} from './ocrSpatial.ts';
import {removeRules,darken,addMargin} from './ocrPreprocess.ts';
import {findUnreadInk,type UnreadInk} from './ocrUnreadInk.ts';

export type GrayRaster={width:number;height:number;gray:Uint8ClampedArray};
export type ImageOps={
  decode(bytes:Uint8Array):GrayRaster;
  encode(r:GrayRaster):Uint8Array;
  rotate(r:GrayRaster,turn:RasterQuarterTurn):GrayRaster;
  scale(r:GrayRaster,factor:number):GrayRaster;
  enhance(r:GrayRaster):GrayRaster;
};
type OcrWorker={recognize(image:any,opts:any,out:any):Promise<{data:any}>};
export type PassSummary={turn:RasterQuarterTurn;scale:number;enhanced:boolean;count:number;confidence:number;medianWordHeight:number;
  /** Set on a read made after table rules were painted out. */
  unruled?:boolean};
export type RecognizeResult={
  status:'associations'|'abstain';
  reason:string;
  turn:RasterQuarterTurn|null;
  scale:number|null;
  enhanced?:boolean;
  associations:Association[];
  passes:PassSummary[];
  /** Table-column ink that no OCR word covers (a lost row). Absent when not measured. */
  unreadInk?:UnreadInk[];
};
export const MIN_ASSOCIATIONS=3;
/** Mean OCR confidence below this triggers an enhanced re-read. */
export const WEAK_CONFIDENCE=88;
/** Text below this measured height is re-read at higher resolution. */
export const MIN_WORD_HEIGHT_PX=16;
/** Pages whose long edge is below this are also read at 2x (about 120 dpi on letter paper). */
export const MIN_LONG_EDGE_PX=1000;
type Pass=PassSummary&{associations:Association[];boxes:MeasuredRasterBox[];valueBoxes:MeasuredRasterBox[]};
/** Words below this confidence are candidates for a close-up label re-read. */
const UNREAD_CONFIDENCE=30;
/** Both close-up reads must reach this confidence. */
const REREAD_CONFIDENCE=70;
const MAX_REREADS=8;
const crop=(r:GrayRaster,b:MeasuredRasterBox,pad:number):GrayRaster=>{
  const x0=Math.max(0,Math.floor(b.x0-pad)),y0=Math.max(0,Math.floor(b.y0-pad));
  const width=Math.min(r.width,Math.ceil(b.x1+pad))-x0,height=Math.min(r.height,Math.ceil(b.y1+pad))-y0;
  const gray=new Uint8ClampedArray(width*height);
  for(let y=0;y<height;y++)gray.set(r.gray.subarray((y+y0)*r.width+x0,(y+y0)*r.width+x0+width),y*width);
  return {width,height,gray};
};
/**
 * Page layout analysis can fail on one label that reads well in isolation. Re-read
 * unreadable letter runs alone, at 1x and 2x. A run is replaced only when both reads
 * are confident and name the same listed label alias. Values are never replaced.
 */
async function rereadLabels(words:MeasuredOcrWord[],raster:GrayRaster,ops:ImageOps,worker:OcrWorker,
  config:AssociationConfig,measure:(blocks:any,w:number,h:number)=>MeasuredOcrWord[]):Promise<MeasuredOcrWord[]>{
  const bodyH=median(words.map(w=>w.bbox.y1-w.bbox.y0));
  const runs:MeasuredOcrWord[][]=[];
  for(const w of words.filter(x=>x.confidence<UNREAD_CONFIDENCE).sort((a,b)=>a.bbox.x0-b.bbox.x0)){
    const run=runs.find(r=>{const p=r[r.length-1].bbox,gap=w.bbox.x0-p.x1;
      return gap>=-bodyH&&gap<=bodyH*0.5&&Math.min(p.y1,w.bbox.y1)-Math.max(p.y0,w.bbox.y0)>bodyH*0.5;});
    if(run)run.push(w);else runs.push([w]);
  }
  const candidates=runs.map(run=>({run,box:{
    x0:Math.min(...run.map(w=>w.bbox.x0)),y0:Math.min(...run.map(w=>w.bbox.y0)),
    x1:Math.max(...run.map(w=>w.bbox.x1)),y1:Math.max(...run.map(w=>w.bbox.y1))}}))
    .filter(({run,box})=>{const h=box.y1-box.y0,width=box.x1-box.x0;
      return run.some(w=>/[A-Za-z]{2}/.test(w.text))&&h>=bodyH*0.6&&h<=bodyH*2.5&&width>=h&&width<=h*10;})
    .sort((a,b)=>a.box.y0-b.box.y0).slice(0,MAX_REREADS);
  let out=words;
  for(const {run,box} of candidates){
    const region=crop(raster,box,Math.round((box.y1-box.y0)*0.15));
    const reads:{text:string;field:string;confidence:number}[]=[];
    for(const factor of [1,2]){
      const r=factor===1?region:ops.scale(region,factor);
      const {data}=await worker.recognize(ops.encode(r),{},{text:true,blocks:true});
      const found=measure(data.blocks,r.width,r.height);
      const text=found.map(w=>w.text).join(' ');
      const field=aliasField(text,config),confidence=Math.min(...found.map(w=>w.confidence));
      if(!field||!(confidence>=REREAD_CONFIDENCE))break;
      reads.push({text,field,confidence});
    }
    if(reads.length!==2||reads[0].field!==reads[1].field)continue;
    out=out.filter(w=>!run.includes(w));
    out.push({...run[0],text:reads[0].text,confidence:Math.min(reads[0].confidence,reads[1].confidence),bbox:box});
  }
  return out;
}

/** Values below this confidence, or failing the field syntax, are read again alone. */
export const VALUE_REREAD_CONFIDENCE=90;
const VALUE_READ={tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789./,$'};
/**
 * Page reads lose small marks and confuse digits inside a value. Read the value box alone,
 * twice: 3x upscaled, and the same darkened. The text changes only when both reads are
 * identical, match the field syntax, and either the page read failed that syntax or both
 * reads are more confident than it. Every character comes from pixels. Boxes are unchanged,
 * and confidence is never raised.
 */
async function rereadValues(associations:Association[],raster:GrayRaster,turn:RasterQuarterTurn,ops:ImageOps,
  worker:OcrWorker,config:AssociationConfig,measure:(blocks:any,w:number,h:number)=>MeasuredOcrWord[]):Promise<Association[]>{
  const out:Association[]=[];
  for(const a of associations){
    out.push(a);
    const pattern=config.fields.find(f=>f.field===a.field)?.valuePattern;
    // Digit values only. Words such as month names are outside the digit character set.
    if(!pattern||!/\d/.test(a.valueText)||/[A-Za-z]{3}/.test(a.valueText))continue;
    const valid=pattern.test(a.valueText);
    if(valid&&a.confidence>=VALUE_REREAD_CONFIDENCE)continue;
    const b=a.valueBox,textHeight=turn===90||turn===270?b.x1-b.x0:b.y1-b.y0;
    const region=crop(raster,b,Math.max(2,Math.round(textHeight*0.2)));
    const large=ops.scale(turn===0?region:ops.rotate(region,turn),3);
    const reads:{text:string;confidence:number}[]=[];
    for(const view of [large,darken(large)]){
      const r=addMargin(view,10);
      const {data}=await worker.recognize(ops.encode(r),VALUE_READ,{text:true,blocks:true});
      const words=measure(data.blocks,r.width,r.height);
      const text=words.map(w=>w.text).join(' ');
      if(!pattern.test(text)||(reads.length&&text!==reads[0].text))break;
      reads.push({text,confidence:Math.min(...words.map(w=>w.confidence))});
    }
    if(reads.length!==2||reads[0].text===a.valueText)continue;
    const confidence=Math.min(reads[0].confidence,reads[1].confidence);
    if(valid&&!(confidence>a.confidence))continue;
    const kept=Math.min(a.confidence,confidence);
    out[out.length-1]={...a,valueText:reads[0].text,confidence:kept,syntaxValid:kept>=MIN_DIGIT_CONFIDENCE};
  }
  return out;
}
/** After the re-read, a value below the re-read confidence stays visible but is flagged for review. */
function flagLowConfidence(associations:Association[]):Association[]{
  return associations.map(a=>a.syntaxValid&&a.confidence<VALUE_REREAD_CONFIDENCE?{...a,syntaxValid:false}:a);
}
/** Read pixel size from a baseline or progressive JPEG header. Null if absent. */
export function jpegSize(b:Uint8Array):{width:number;height:number}|null{
  if(b.length<4||b[0]!==0xFF||b[1]!==0xD8)return null;
  let i=2;
  while(i+9<b.length){
    if(b[i]!==0xFF){i++;continue;}
    const m=b[i+1];
    if(m===0xFF){i++;continue;}
    if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)){i+=2;continue;}
    const len=(b[i+2]<<8)|b[i+3];
    if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC)
      return {height:(b[i+5]<<8)|b[i+6],width:(b[i+7]<<8)|b[i+8]};
    i+=2+len;
  }
  return null;
}
const median=(a:number[])=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
function backToOriginal(box:MeasuredRasterBox,scale:number,ow:number,oh:number,turn:RasterQuarterTurn){
  const b={x0:box.x0/scale,y0:box.y0/scale,x1:box.x1/scale,y1:box.y1/scale};
  const cw=turn===90||turn===270?oh:ow,ch=turn===90||turn===270?ow:oh;
  b.x1=Math.min(b.x1,cw);b.y1=Math.min(b.y1,ch);
  return reorientedBoxToOriginalPixels(b,ow,oh,turn);
}
export async function recognizeAssociations(args:{
  worker:OcrWorker;jpeg:Uint8Array;page:number;config:AssociationConfig;
  orient:boolean;imageOps?:ImageOps;
  /** Filters the returned associations only. Pass and orientation selection ignore it. */
  requestedLabels?:readonly string[];
  measuredTesseractWords:(blocks:any,w:number,h:number)=>MeasuredOcrWord[];
}):Promise<RecognizeResult>{
  const {worker,jpeg,page,config,measuredTesseractWords,imageOps}=args;
  const raster=imageOps?imageOps.decode(jpeg):null;
  const size=raster??jpegSize(jpeg);
  const ow=size?.width as number,oh=size?.height as number;
  const abstain=(reason:string,passes:PassSummary[]=[]):RecognizeResult=>
    ({status:'abstain',reason,turn:null,scale:null,associations:[],passes});
  if(!Number.isSafeInteger(ow)||!Number.isSafeInteger(oh))return abstain('unknown-source-geometry');
  const run=async(turn:RasterQuarterTurn,scale:number,enh=false,source=raster):Promise<Pass>=>{
    let bytes=jpeg,w=ow,h=oh,plain=source;
    if(turn!==0||scale!==1||enh||source!==raster){
      if(!imageOps||!source)throw new Error('imageOps required');
      let r=turn===0?source:imageOps.rotate(source,turn);
      if(scale!==1)r=imageOps.scale(r,scale);
      plain=r;
      if(enh)r=imageOps.enhance(r);
      bytes=imageOps.encode(r);w=r.width;h=r.height;
    }
    const {data}=await worker.recognize(bytes,{},{text:true,blocks:true});
    let words=measuredTesseractWords(data.blocks,w,h);
    // The close-up reads use the un-enhanced pixels of this pass; boxes stay in its frame.
    if(imageOps&&plain)words=await rereadLabels(words,plain,imageOps,worker,config,measuredTesseractWords);
    const input={page,imageWidth:w,imageHeight:h,words,config};
    const res=associateLabelValues(input);
    const shown=args.requestedLabels?.length?
      associateLabelValues({...input,requestedLabels:args.requestedLabels}):res;
    const associations=shown.associations.map(a=>({...a,
      valueBox:backToOriginal(a.valueBox,scale,ow,oh,turn),
      labelBox:backToOriginal(a.labelBox,scale,ow,oh,turn)}));
    return {turn,scale,enhanced:enh,count:res.associations.length,confidence:data.confidence??0,
      medianWordHeight:median(words.map(x=>x.bbox.y1-x.bbox.y0)),associations,
      boxes:words.map(x=>backToOriginal(x.bbox,scale,ow,oh,turn)),
      valueBoxes:words.filter(x=>/\d/.test(x.text)).map(x=>backToOriginal(x.bbox,scale,ow,oh,turn))};
  };
  const better=(a:Pass,b:Pass)=>a.count!==b.count?a.count>b.count:a.confidence>b.confidence;
  const passes:Pass[]=[await run(0,1)];
  const summary=()=>passes.map(({associations:_a,boxes:_b,valueBoxes:_v,...s})=>s);
  const upright=passes[0];
  // Resolution normalization: small measured text is re-read at 2x.
  const smallText=(p:Pass)=>p.medianWordHeight>0&&p.medianWordHeight<MIN_WORD_HEIGHT_PX;
  const smallPage=Math.max(ow,oh)<MIN_LONG_EDGE_PX;
  if(imageOps&&(smallPage||smallText(upright)))passes.push(await run(0,2));
  // Degraded page: weak OCR confidence triggers one enhanced re-read.
  if(imageOps&&upright.confidence<WEAK_CONFIDENCE){
    passes.push(await run(0,(smallPage||smallText(upright))?2:1,true));
  }
  let best=passes.reduce((a,b)=>better(b,a)?b:a);
  const accept=async(p:Pass,reason:string):Promise<RecognizeResult>=>{
    const associations=imageOps&&raster?
      flagLowConfidence(await rereadValues(p.associations,raster,p.turn,imageOps,worker,config,measuredTesseractWords)):p.associations;
    return {
      status:p.associations.length?'associations':'abstain',
      reason:p.associations.length?reason:'no-requested-label-value',
      turn:p.turn,scale:p.scale,enhanced:p.enhanced,associations,
      unreadInk:imageOps&&raster?findUnreadInk({ink:imageOps.enhance(raster),boxes:p.valueBoxes,associations,turn:p.turn}):undefined,
      passes:summary()};
  };
  if(best.count>=MIN_ASSOCIATIONS)return accept(best,'upright-measured');
  if(!args.orient||!imageOps)return abstain('weak-without-orientation-pass',summary());
  for(const turn of [90,180,270] as RasterQuarterTurn[]){
    const p=await run(turn,1);passes.push(p);
    if(imageOps&&(smallPage||smallText(p)))passes.push(await run(turn,2));
  }
  const perTurn=([0,90,180,270] as RasterQuarterTurn[]).map(t=>
    passes.filter(p=>p.turn===t).reduce((a,b)=>better(b,a)?b:a)).sort((a,b)=>b.count-a.count);
  const unique=async(ranked:Pass[],reason:string):Promise<RecognizeResult>=>{
    const [first,second]=ranked;
    if(first.count<MIN_ASSOCIATIONS)return abstain('no-orientation-reached-minimum-associations',summary());
    if(second&&second.count>0&&first.count<second.count*1.5)
      return abstain('competing-orientation-candidates',summary());
    return accept(first,reason);
  };
  const result=await unique(perTurn,'unique-measured-orientation');
  // Requested-label imports only: without a restriction, a recovered page also adds
  // values for wording the user may not want (measured on development data).
  if(result.reason!=='no-orientation-reached-minimum-associations'||!args.requestedLabels?.length)return result;
  // Page layout analysis can drop the whole content of a ruled table. Only when every
  // orientation failed, read again with the rules painted out. Pixel geometry is unchanged.
  const unruled=removeRules(raster!);
  if(unruled.gray.every((v,i)=>v===raster!.gray[i]))return abstain(result.reason,summary());
  const retry:Pass[]=[];
  for(const turn of [0,90,180,270] as RasterQuarterTurn[]){
    const p={...await run(turn,1,false,unruled),unruled:true};
    passes.push(p);retry.push(p);
  }
  return unique(retry.sort((a,b)=>b.count-a.count),'unique-measured-orientation-without-rules');
}
