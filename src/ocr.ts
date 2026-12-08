/**
 * Self-contained offline English OCR. No network, local English traineddata.
 * All object URLs are created from code/data embedded in the HTML bundle.
 */
import { createWorker, OEM } from 'tesseract.js';
import { measuredTesseractWords } from './ocrWords.ts';
import { associateRaster, grayFromRgba, failedAssociations, controlledWorker, throwIfCancelled, unrequestedPage,
  type OcrControl, type SpatialAssociations } from './ocrAssociationRun.ts';
import { assessSpatialOcrRows } from './ocrSpatial.ts';
import { selectMeasuredRasterOrientation, type MeasuredOrientationPass } from './ocrOrientation.ts';
import type { RasterQuarterTurn } from './ocrGeometryRotation.ts';
import type {MeasuredOcrWord} from './ocrSpatial.ts';
import tesseractWorker from 'virtual:ocr-worker';
import tesseractCore from 'virtual:ocr-core';
import englishDataUri from 'virtual:ocr-eng';

export type OcrResult = { text:string; confidence:number; width:number; height:number;
  /** Actual Tesseract pixel-space word envelopes; never inferred text offsets. */
  words?:MeasuredOcrWord[];
  /** Spatial-layer intermediate for image imports. Unverified; never edits `text`. */
  associations?:SpatialAssociations;
  /** Exact correction applied to a real source canvas; still unverified OCR. */
  orientationCorrection?:{sourceClockwiseTurn:RasterQuarterTurn;originalWidth:number;originalHeight:number} };

let pendingWorker:Promise<Awaited<ReturnType<typeof createWorker>>>|null=null;
let activeUrls:string[]=[];
const VIRTUAL_ENG='https://ocr-assets.invalid/eng.traineddata.gz';
const MAX_IMAGE_PIXELS=5_000_000;
const MAX_DIM=3600;

function revokeAssets(){
  for(const u of activeUrls) URL.revokeObjectURL(u);
  activeUrls=[];
}
function blobUrl(contents:BlobPart[],type:string):string {
  const url=URL.createObjectURL(new Blob(contents,{type}));
  activeUrls.push(url);
  return url;
}
async function makeWorker(){
  try{
    // Embed language bytes directly into the classic worker. Blob URLs made by a
    // file:// document may be inaccessible to a blob:null worker in Chromium.
    const languageBase64=englishDataUri.split(',')[1];
    if(!languageBase64 || languageBase64.length<1000)throw new Error('Embedded English OCR language data is missing.');

    // The v7 worker requests this precise, virtual URL. Intercept only this asset
    // inside the worker; block all outbound HTTP(S) traffic.
    const prefix=[
      "'use strict';",
      "const _ocrFetch=self.fetch.bind(self);",
      'const _ocrBase64='+JSON.stringify(languageBase64)+';',
      'const _ocrVirtual='+JSON.stringify(VIRTUAL_ENG)+';',
      'let _ocrLanguageBytes=null;',
      'self.fetch=function(input,opts){',
      'const url=String(input&&input.url||input);',
      'if(url===_ocrVirtual){',
      'if(!_ocrLanguageBytes){const b=atob(_ocrBase64);const out=new Uint8Array(b.length);for(let i=0;i<b.length;i++)out[i]=b.charCodeAt(i);_ocrLanguageBytes=out;}',
      'return Promise.resolve(new Response(_ocrLanguageBytes,{status:200,headers:{"content-type":"application/gzip"}}));',
      '}',
      'if(/^https?:/i.test(url))return Promise.reject(new Error("OCR worker refuses network requests: "+url));',
      'console.error("[OCR local fetch]",url.slice(0,120));',
      'return _ocrFetch(input,opts);',
      '};'
    ].join('\n');
    // Chromium may reject importScripts(blob:null/...) from a file:// worker.
    // Execute the self-contained Emscripten core in this same classic Worker
    // before the Tesseract dispatcher starts. No secondary importScripts call.
    const workerUrl=blobUrl([prefix,'\n',tesseractCore,'\n',tesseractWorker],'text/javascript');
    const worker=await createWorker('eng',OEM.LSTM_ONLY,{
      workerPath:workerUrl,workerBlobURL:false,
      corePath:'https://ocr-assets.invalid/embedded-core.js',
      langPath:VIRTUAL_ENG.replace(/\/eng\.traineddata\.gz$/,''),
      cacheMethod:'none',
      gzip:true,
      errorHandler:(error:unknown)=>console.error('Offline OCR worker:',error)
    });
    return worker;
  }catch(error){
    revokeAssets();
    throw error;
  }
}
async function getWorker(){
  if(!pendingWorker)pendingWorker=makeWorker().catch(error=>{pendingWorker=null;throw error;});
  return pendingWorker;
}
function sizeOk(width:number,height:number){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||
     width>MAX_DIM||height>MAX_DIM||width*height>MAX_IMAGE_PIXELS){
    throw new Error('OCR image is too large. Maximum 3,600 pixels per side and 5 million pixels.');
  }
}
const MAX_ORIENTATION_PIXELS=2_500_000;
async function recognizeOneCanvas(canvas:HTMLCanvasElement,control:OcrControl,stage:string):Promise<OcrResult>{
  throwIfCancelled(control.signal);
  const worker=controlledWorker(await getWorker(),control,stage);
  const {data}=await worker.recognize(canvas,{}, {text:true,blocks:true});
  const text=(data.text||'').trim();
  const confidence=Number.isFinite(data.confidence)?Math.max(0,Math.min(100,data.confidence)):0;
  const words=measuredTesseractWords(data.blocks,canvas.width,canvas.height);
  return {text,confidence,width:canvas.width,height:canvas.height,words};
}
function counterRotateCanvas(source:HTMLCanvasElement,turn:90|180|270):HTMLCanvasElement{
  const canvas=document.createElement('canvas');
  canvas.width=turn===180?source.width:source.height;
  canvas.height=turn===180?source.height:source.width;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw new Error('Canvas rotation is unavailable for offline OCR.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  if(turn===90){ctx.translate(0,canvas.height);ctx.rotate(-Math.PI/2);}
  else if(turn===180){ctx.translate(canvas.width,canvas.height);ctx.rotate(Math.PI);}
  else{ctx.translate(canvas.width,0);ctx.rotate(Math.PI/2);}
  ctx.drawImage(source,0,0);
  return canvas;
}
export async function recognizeCanvas(canvas:HTMLCanvasElement,control:OcrControl={}):Promise<OcrResult>{
  sizeOk(canvas.width,canvas.height);
  const primary=await recognizeOneCanvas(canvas,control,'text read');
  // Do not override a readable transcription or an already observed table.
  // Limit four actual OCR passes to smaller low-confidence pages; no external
  // service, EXIF guess, numeric correction or ground-truth value is used.
  if(primary.confidence>=75||canvas.width*canvas.height>MAX_ORIENTATION_PIXELS||
     assessSpatialOcrRows({page:1,imageWidth:primary.width,imageHeight:primary.height,
       text:primary.text,words:primary.words??[]}).status==='candidates')return primary;
  const passes:MeasuredOrientationPass[]=[{turn:0,...primary,words:primary.words??[]}];
  try{
    for(const turn of [90,180,270] as const){
      const rotated=counterRotateCanvas(canvas,turn);
      const observed=await recognizeOneCanvas(rotated,control,'rotation '+turn+' read');
      passes.push({turn,...observed,words:observed.words??[]});
    }
    const chosen=selectMeasuredRasterOrientation(canvas.width,canvas.height,passes);
    if(chosen.status!=='candidate-for-human-review'||!chosen.selected||
       chosen.selected.turn===0)return primary;
    const selected=chosen.selected;
    return {text:selected.text,confidence:selected.confidence,
      width:selected.width,height:selected.height,words:selected.words,
      orientationCorrection:{sourceClockwiseTurn:selected.turn,
        originalWidth:canvas.width,originalHeight:canvas.height}};
  }catch{
    throwIfCancelled(control.signal);
    // A failed alternate OCR or rotation is never allowed to replace the
    // original observed transcription or counterfeit provenance.
    return primary;
  }
}
/** Label-value associations in the pixel frame of this canvas. */
export async function associateCanvas(canvas:HTMLCanvasElement,page:number,
  control:OcrControl={}):Promise<SpatialAssociations>{
  const unrequested=unrequestedPage(page,canvas.width,canvas.height,control.requestedLabels);
  if(unrequested)return unrequested;
  try{
    sizeOk(canvas.width,canvas.height);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw new Error('Canvas rendering is unavailable.');
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    return await associateRaster(controlledWorker(await getWorker(),control,'label-value read'),grayFromRgba(pixels,canvas.width,canvas.height),page,
      control.requestedLabels);
  }catch(error){
    throwIfCancelled(control.signal);
    console.error('Offline OCR association:',error);
    return failedAssociations(page,canvas.width,canvas.height,control.requestedLabels);
  }
}
export async function recognizeImage(file:File,control:OcrControl={}):Promise<OcrResult>{
  if(file.size===0||file.size>20*1024*1024)throw new Error('Image must be between 1 byte and 20 MB.');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Only PNG, JPEG and WebP images are supported for OCR.');
  const bitmap=await createImageBitmap(file);
  try{
    sizeOk(bitmap.width,bitmap.height);
    const canvas=document.createElement('canvas');
    canvas.width=bitmap.width;canvas.height=bitmap.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw new Error('Canvas rendering is unavailable.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0);
    const result=await recognizeCanvas(canvas,control);
    return {...result,associations:await associateCanvas(canvas,1,control)};
  }finally{bitmap.close();}
}
export function ocrLanguage():string{return 'English (embedded)';}
export async function terminateOcr():Promise<void>{
  const pending=pendingWorker;
  pendingWorker=null;
  if(pending){try{(await pending).terminate();}catch{/* cleanup after failure */}}
  revokeAssets();
}
