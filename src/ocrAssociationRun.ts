/**
 * App entry to the spatial layer. Runs the SAME recognizeAssociations path,
 * config and raster operations as tests/association-benchmark.mjs.
 * No DOM and no Node API: the caller supplies RGBA pixels and the OCR worker.
 * Results are an unverified intermediate. They never edit OCR text or evidence.
 */
import {zlibSync} from 'fflate';
import {PENSION_FIELDS,REQUEST_ALIASES,labelKey,type Association} from './ocrAssociate.ts';
import {recognizeAssociations,type GrayRaster,type ImageOps,type RecognizeResult} from './ocrRecognize.ts';
import {rotateQuarter,scaleBilinear,enhance} from './ocrPreprocess.ts';
import {measuredTesseractWords} from './ocrWords.ts';

export type SpatialAssociations=RecognizeResult&{
  page:number;
  /** Pixel frame of every box: the ORIGINAL decoded image or rendered PDF page. */
  imageWidth:number;imageHeight:number;
  /** Labels the user asked for. The app returns no value without them. */
  requestedLabels?:string[];
};
/** One label per line or comma. Blank input requests nothing. */
export function parseRequestedLabels(input:string):string[]{
  const seen=new Set<string>();
  return input.split(/[\n,;]+/).map(s=>s.trim()).filter(s=>{
    const key=labelKey(s);
    if(!key||seen.has(key))return false;
    seen.add(key);return true;
  });
}
/** Every wording of the field this label names, itself included. */
const aliasesOf=(label:string):readonly string[]=>
  REQUEST_ALIASES.find(group=>group.some(a=>labelKey(a)===labelKey(label)))??[label];
/** Requested fields with no value on this page, including abstained and failed pages.
 *  One entry per field, named by its first requested wording. */
export function notFoundLabels(result:SpatialAssociations):string[]{
  const found=new Set(result.associations.map(a=>labelKey(a.labelText)));
  const seen=new Set<string>();
  return (result.requestedLabels??[]).filter(label=>{
    const keys=aliasesOf(label).map(labelKey),field=keys[0];
    if(seen.has(field))return false;
    seen.add(field);
    return !keys.some(key=>found.has(key));
  });
}
/**
 * Table rows with no value for a requested field. The rows of one section share one row index.
 * A field with no association at a row index that another requested field has is "not found".
 * A row that no requested field has cannot be seen here (see STATE).
 */
export function notFoundRows(result:SpatialAssociations):{label:string;section:string|null;ordinal:number}[]{
  const asked=new Set((result.requestedLabels??[]).flatMap(l=>aliasesOf(l).map(labelKey)));
  const rel=result.associations.filter(a=>!asked.size||asked.has(labelKey(a.labelText)));
  const out:{label:string;section:string|null;ordinal:number}[]=[];
  for(const section of new Set(rel.map(a=>a.section))){
    const inSection=rel.filter(a=>a.section===section);
    const fields=new Map(inSection.map(a=>[a.field,a.labelText.replace(/[:\s]+$/,'')]));
    const rows=[...new Set(inSection.map(a=>a.ordinal))].sort((x,y)=>x-y);
    for(const ordinal of Array.from({length:Math.max(...rows)+1},(_,i)=>i))
      for(const [field,label] of fields)
        if(!inSection.some(a=>a.field===field&&a.ordinal===ordinal))out.push({label,section,ordinal});
  }
  return out;
}
/**
 * Lost rows: a gap between two detected rows of more than 1.5 times the median row pitch.
 * `after` is the ordinal of the row before the gap. Needs three rows to know a pitch.
 */
export function lostRows(result:{turn:number|null;associations:readonly Association[]}):{section:string|null;after:number;count:number}[]{
  const alongY=result.turn!==90&&result.turn!==270;
  const out:{section:string|null;after:number;count:number}[]=[];
  const cells=result.associations.filter(a=>a.relation==='table-cell');
  for(const section of new Set(cells.map(a=>a.section))){
    const rows=new Map<number,number[]>();
    for(const a of cells.filter(c=>c.section===section)){
      const b=a.valueBox,c=alongY?(b.y0+b.y1)/2:(b.x0+b.x1)/2;
      (rows.get(a.ordinal)??rows.set(a.ordinal,[]).get(a.ordinal)!).push(c);
    }
    const ordered=[...rows.entries()].sort((x,y)=>x[0]-y[0])
      .map(([ordinal,cs])=>({ordinal,c:cs.reduce((s,v)=>s+v,0)/cs.length}));
    if(ordered.length<3)continue;
    const gaps=ordered.slice(1).map((r,i)=>Math.abs(r.c-ordered[i].c));
    const pitch=[...gaps].sort((x,y)=>x-y)[Math.floor(gaps.length/2)];
    gaps.forEach((g,i)=>{if(g>pitch*1.5)out.push({section,after:ordered[i].ordinal,count:Math.max(1,Math.round(g/pitch)-1)});});
  }
  return out;
}
/** App boundary: with no requested label the page returns no value and is not read.
 *  Null means labels were requested. The spatial layer itself is not restricted. */
export function unrequestedPage(page:number,imageWidth:number,imageHeight:number,
  requestedLabels?:readonly string[]):SpatialAssociations|null{
  if(requestedLabels?.some(label=>labelKey(label)))return null;
  return {status:'abstain',reason:'no-requested-labels',turn:null,scale:null,associations:[],passes:[],
    page,imageWidth,imageHeight};
}
export function grayFromRgba(rgba:Uint8ClampedArray,width:number,height:number):GrayRaster{
  if(rgba.length!==width*height*4)throw new Error('RGBA length does not match the image size.');
  const gray=new Uint8ClampedArray(width*height);
  for(let i=0,p=0;i<gray.length;i++,p+=4)gray[i]=Math.round(0.299*rgba[p]+0.587*rgba[p+1]+0.114*rgba[p+2]);
  return {width,height,gray};
}
const CRC_TABLE=Uint32Array.from({length:256},(_,n)=>{
  let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0;
});
function chunk(type:string,data:Uint8Array):Uint8Array{
  const out=new Uint8Array(data.length+12),view=new DataView(out.buffer);
  view.setUint32(0,data.length);
  for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);
  out.set(data,8);
  let c=0xFFFFFFFF;
  for(let i=4;i<8+data.length;i++)c=CRC_TABLE[(c^out[i])&255]^(c>>>8);
  view.setUint32(8+data.length,(c^0xFFFFFFFF)>>>0);
  return out;
}
/** Lossless 8-bit grayscale PNG, synchronous as ImageOps requires. */
export function encodeGrayPng({width,height,gray}:GrayRaster):Uint8Array{
  const raw=new Uint8Array((width+1)*height);
  for(let y=0;y<height;y++)raw.set(gray.subarray(y*width,(y+1)*width),y*(width+1)+1);
  const header=new Uint8Array(13),view=new DataView(header.buffer);
  view.setUint32(0,width);view.setUint32(4,height);header[8]=8;
  const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',header),
    chunk('IDAT',zlibSync(raw,{level:1})),chunk('IEND',new Uint8Array(0))];
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let at=0;for(const p of parts){out.set(p,at);at+=p.length;}
  return out;
}
type Worker=Parameters<typeof recognizeAssociations>[0]['worker'];
/** Cancellation and progress for an import. A running OCR read is never interrupted. */
export type OcrControl={signal?:AbortSignal;onStage?:(stage:string)=>void;
  /** Empty or absent: the app returns no label-value candidate. */
  requestedLabels?:readonly string[]};
export function throwIfCancelled(signal?:AbortSignal):void{
  if(signal?.aborted)throw new Error('Document import cancelled. No files were imported.');
}
/** Stops between OCR reads and reports each one. The shared worker stays alive. */
export function controlledWorker(worker:Worker,control:OcrControl,stage:string):Worker{
  let read=0;
  return {recognize:async(image,opts,out)=>{
    throwIfCancelled(control.signal);
    control.onStage?.(stage+' '+(++read));
    const result=await worker.recognize(image,opts,out);
    throwIfCancelled(control.signal);
    return result;
  }};
}
export async function associateRaster(worker:Worker,raster:GrayRaster,page:number,
  requestedLabels?:readonly string[]):Promise<SpatialAssociations>{
  const requested=requestedLabels?.length?[...requestedLabels]:undefined;
  const source=encodeGrayPng(raster);
  const imageOps:ImageOps={
    // recognizeAssociations decodes only the source image, which is already decoded.
    decode:()=>raster,encode:encodeGrayPng,rotate:rotateQuarter,scale:scaleBilinear,enhance
  };
  const result=await recognizeAssociations({worker,jpeg:source,page,config:PENSION_FIELDS,
    orient:true,imageOps,measuredTesseractWords,requestedLabels:requested?.flatMap(aliasesOf)});
  return {...result,page,imageWidth:raster.width,imageHeight:raster.height,requestedLabels:requested};
}
/** A failed spatial pass is an explicit abstention. It never blocks the OCR import. */
export function failedAssociations(page:number,imageWidth:number,imageHeight:number,
  requestedLabels?:readonly string[]):SpatialAssociations{
  return {status:'abstain',reason:'association-failed',turn:null,scale:null,associations:[],passes:[],
    page,imageWidth,imageHeight,requestedLabels:requestedLabels?.length?[...requestedLabels]:undefined};
}
