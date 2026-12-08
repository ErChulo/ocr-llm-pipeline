import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {inflateSync} from 'node:zlib';
import {createWorker,OEM} from 'tesseract.js';
import {decodeGrayJpeg} from './fixtures/rasterOps.mjs';

/** Gray pixels of an 8-bit grayscale PNG. */
function grayPng(png){
  let width,height,idat=[];
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i),type=png.toString('latin1',i+4,i+8),data=png.subarray(i+8,i+8+n);
    if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);assert.deepEqual([data[8],data[9]],[8,0]);}
    if(type==='IDAT')idat.push(data);
    i+=12+n;
  }
  const raw=inflateSync(Buffer.concat(idat)),out=new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0,f=raw[y*(width+1)];x<width;x++){
    const at=y*width+x,a=x?out[at-1]:0,b=y?out[at-width]:0,c=x&&y?out[at-width-1]:0,p=a+b-c;
    const pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
    out[at]=raw[y*(width+1)+x+1]+[0,a,b,(a+b)>>1,pa<=pb&&pa<=pc?a:pb<=pc?b:c][f];
  }
  return out;
}
// The app receives libjpeg pixels (browser canvas). The Node harness must give the same pixels.
test('harness JPEG decode equals the libjpeg decode of the OCR core, pixel for pixel',async()=>{
  const worker=await createWorker('eng',OEM.LSTM_ONLY,{
    langPath:resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int'),cacheMethod:'none',gzip:true});
  try{
    for(const name of ['dev/dev-019','dev3/dev3-088','dev4/dev4-030']){
      const bytes=readFileSync(resolve('bench/ocr-spatial',name+'.jpg'));
      const url=(await worker.recognize(bytes,{},{imageGrey:true})).data.imageGrey;
      const core=grayPng(Buffer.from(url.split(',')[1],'base64')),own=decodeGrayJpeg(bytes).gray;
      assert.equal(core.length,own.length);
      let differ=0;for(let i=0;i<own.length;i++)differ+=own[i]!==core[i];
      assert.equal(differ,0,name);
    }
  }finally{await worker.terminate();}
});
