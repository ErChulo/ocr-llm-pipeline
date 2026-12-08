import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recognizeAssociations} from '../src/ocrRecognize.ts';
import {PENSION_FIELDS} from '../src/ocrAssociate.ts';
import {rotateQuarter,scaleBilinear,enhance} from '../src/ocrPreprocess.ts';

const word=(text,confidence,x0,y0)=>({text,confidence,bbox:{x0,y0,x1:x0+text.length*10,y1:y0+20}});
/** Scripted OCR: the first read is the page; close-up reads of a value come from `closeUps`. */
async function run(value,confidence,closeUps){
  const rows=[['DOB:','01/02/1950'],['Hire Date:','03/04/1980'],['Credited Service:',value]];
  const page=rows.flatMap(([label,v],i)=>{let x=100;
    return [...label.split(' '),v].map(t=>{const w=word(t,t===value?confidence:96,x,100+i*100);x=w.bbox.x1+8;return w;});});
  const calls=[];
  const worker={recognize:async(_image,opts)=>{
    calls.push(opts);
    if(!opts.tessedit_pageseg_mode)return {data:{blocks:page,confidence:95}};
    const [text,conf]=closeUps.shift();
    return {data:{blocks:[word(text,conf,0,0)]}};
  }};
  const raster={width:1200,height:500,gray:new Uint8ClampedArray(1200*500).fill(255)};
  const result=await recognizeAssociations({worker,jpeg:new Uint8Array(0),page:1,config:PENSION_FIELDS,orient:true,
    imageOps:{decode:()=>raster,encode:()=>new Uint8Array(0),rotate:rotateQuarter,scale:scaleBilinear,enhance},
    measuredTesseractWords:blocks=>blocks});
  const found=result.associations.find(a=>a.field==='service_years');
  return {found,closeUps:calls.filter(o=>o.tessedit_pageseg_mode).length,source:page.at(-1)};
}
test('a decimal point seen by both close-up reads replaces a value that fails the syntax',async()=>{
  const {found,closeUps,source}=await run('294',93,[['29.4',60],['29.4',70]]);
  assert.equal(closeUps,2);
  assert.equal(found.valueText,'29.4');
  assert.equal(found.confidence,60);
  assert.equal(found.syntaxValid,false);
  assert.deepEqual(found.valueBox,source.bbox);
});
test('disagreeing or invalid close-up reads keep the page read',async()=>{
  assert.equal((await run('294',93,[['29.4',99],['23.4',99]])).found.valueText,'294');
  assert.equal((await run('294',93,[['294',99]])).found.valueText,'294');
});
test('a value with valid syntax changes only when both close-up reads are more confident',async()=>{
  assert.equal((await run('29.4',85,[['23.4',80],['23.4',99]])).found.valueText,'29.4');
  const better=(await run('29.4',85,[['23.4',90],['23.4',99]])).found;
  assert.deepEqual([better.valueText,better.confidence],['23.4',85]);
});
test('a confident value with valid syntax is not read again',async()=>{
  assert.equal((await run('29.4',90,[])).closeUps,0);
});
