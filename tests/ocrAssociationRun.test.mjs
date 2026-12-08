import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createWorker,OEM} from 'tesseract.js';
import {associateRaster,encodeGrayPng,grayFromRgba} from '../src/ocrAssociationRun.ts';
import {recognizeAssociations} from '../src/ocrRecognize.ts';
import {PENSION_FIELDS} from '../src/ocrAssociate.ts';
import {rotateQuarter,scaleBilinear,enhance} from '../src/ocrPreprocess.ts';
import {measuredTesseractWords} from '../src/ocrWords.ts';
import {correctOcrText} from '../src/ocrCorrections.ts';
import {decodeGrayJpeg,encodePng} from './fixtures/rasterOps.mjs';
import {inflateSync} from 'node:zlib';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');

test('gray conversion keeps gray pixels exact and rejects a wrong size',()=>{
  const r=grayFromRgba(Uint8ClampedArray.of(0,0,0,255,137,137,137,255,255,0,0,255),3,1);
  assert.deepEqual([...r.gray],[0,137,76]);
  assert.throws(()=>grayFromRgba(new Uint8ClampedArray(4),2,1));
});
test('browser PNG holds the same header, filtered rows and checksums as the benchmark PNG',()=>{
  const raster={width:5,height:3,gray:Uint8ClampedArray.from({length:15},(_,i)=>i*17)};
  const parts=png=>{const b=Buffer.from(png),out={};for(let i=8;i<b.length;){const n=b.readUInt32BE(i);
    out[b.toString('latin1',i+4,i+8)]={data:b.subarray(i+8,i+8+n),crc:b.readUInt32BE(i+8+n)};i+=12+n;}return out;};
  const app=parts(encodeGrayPng(raster)),bench=parts(encodePng(raster));
  assert.deepEqual(app.IHDR,bench.IHDR);
  assert.deepEqual(inflateSync(app.IDAT.data),inflateSync(bench.IDAT.data));
  assert.deepEqual(app.IEND,bench.IEND);
});
test('app path returns the benchmark-path associations in original pixels (dev fixture, real OCR)',async()=>{
  const dir=resolve('bench/ocr-spatial/dev');
  const entry=JSON.parse(readFileSync(resolve(dir,'manifest.json'),'utf8')).documents[0];
  const bytes=readFileSync(resolve(dir,entry.image));
  const raster=decodeGrayJpeg(bytes);
  const worker=await createWorker('eng',OEM.LSTM_ONLY,{
    langPath:resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int'),cacheMethod:'none',gzip:true});
  try{
    const app=await associateRaster(worker,raster,1);
    const bench=await recognizeAssociations({worker,jpeg:bytes,page:1,config:PENSION_FIELDS,orient:true,
      imageOps:{decode:()=>raster,encode:encodePng,rotate:rotateQuarter,scale:scaleBilinear,enhance},
      measuredTesseractWords});
    assert.ok(app.associations.length>=3);
    assert.deepEqual([app.imageWidth,app.imageHeight],[raster.width,raster.height]);
    const key=a=>[a.field,a.section,a.ordinal,a.valueText,a.syntaxValid];
    assert.deepEqual(app.associations.map(key),bench.associations.map(key));
    for(const a of app.associations)for(const b of [a.valueBox,a.labelBox])
      assert.ok(b.x0>=0&&b.y0>=0&&b.x1<=raster.width&&b.y1<=raster.height);
  }finally{await worker.terminate();}
});
test('OCR correction discards associations only for the edited record',()=>{
  const first='Page 1:\nalpha\n\n',second='Page 2:\nbeta\n\n';
  const record=(start,text,page)=>({start,end:start+text.length,label:'Page '+page,
    location:{kind:'pdf-page-ocr',page},ocrAssociations:{page}});
  const doc={id:'d',name:'d.pdf',text:first+second,mimeType:'application/pdf',sizeBytes:1,
    provenance:{source:'pdf-ocr',precision:'page',fileName:'d.pdf'},
    records:[record(0,first,1),record(first.length,second,2)]};
  const fixed=correctOcrText(doc,0,'gamma');
  assert.equal(fixed.records[0].ocrAssociations,undefined);
  assert.deepEqual(fixed.records[1].ocrAssociations,{page:2});
});
test('image and scanned-PDF imports, supplement re-parse and review view are wired',()=>{
  assert.match(read('../src/ocr.ts'),/associations:await associateCanvas\(canvas,1,control\)/);
  assert.match(read('../src/pipeline.ts'),/ocrAssociations:data\.associations/);
  assert.match(read('../src/pipeline.ts'),/associate:async \(canvas,page\)/);
  assert.match(read('../src/pdfText.ts'),/ocrSpatial:spatial,ocrAssociations:associations/);
  assert.match(read('../src/App.tsx'),/ocrMixedPages:true,associate:associateCanvas/);
  assert.match(read('../src/App.tsx'),/<OcrAssociationReview records=\{active\.records\}\/>/);
});
