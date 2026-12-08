import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createWorker,OEM} from 'tesseract.js';
import {associateRaster,controlledWorker} from '../src/ocrAssociationRun.ts';
import {importDocumentBatch} from '../src/importBatch.ts';
import {parsePdf} from '../src/pdfText.ts';
import {decodeGrayJpeg} from './fixtures/rasterOps.mjs';
import {createSyntheticPdf} from './pdf-fixture.mjs';

const cancelled=/cancelled.*No files were imported/;

test('cancel stops between association reads and the same worker stays usable (dev fixture, real OCR)',async()=>{
  const dir=resolve('bench/ocr-spatial/dev');
  const entry=JSON.parse(readFileSync(resolve(dir,'manifest.json'),'utf8')).documents[0];
  const raster=decodeGrayJpeg(readFileSync(resolve(dir,entry.image)));
  const worker=await createWorker('eng',OEM.LSTM_ONLY,{
    langPath:resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int'),cacheMethod:'none',gzip:true});
  let reads=0;
  const counted={recognize:(...a)=>{reads++;return worker.recognize(...a);}};
  try{
    const controller=new AbortController();
    const stages=[];
    // Cancel while the first read is announced: that read ends, no further read starts.
    const control={signal:controller.signal,onStage:s=>{stages.push(s);controller.abort();}};
    await assert.rejects(associateRaster(controlledWorker(counted,control,'label-value read'),raster,1),cancelled);
    assert.equal(reads,1);
    assert.deepEqual(stages,['label-value read 1']);
    const after=await associateRaster(controlledWorker(counted,{},'label-value read'),raster,1);
    assert.ok(after.associations.length>=3);
  }finally{await worker.terminate();}
});
test('batch hands the signal and numbered progress to the importer and commits nothing after cancel',async()=>{
  const controller=new AbortController(),stages=[];
  const file=new File(['fictional'],'fictional.txt');
  await assert.rejects(importDocumentBatch([file],[],async(_f,control)=>{
    assert.equal(control.signal,controller.signal);
    control.onStage('text read 1');
    controller.abort();
    control.onStage('text read 2');
    return {documents:[{id:'a',name:'a',text:'x',sizeBytes:1}],notes:[]};
  },undefined,controller.signal,s=>stages.push(s)),cancelled);
  assert.deepEqual(stages,['File 1 of 1, text read 1']);
});
test('PDF import reports each page, stops at the next page after cancel and returns no document',async()=>{
  const bytes=createSyntheticPdf([['Fictional page one.'],['Fictional page two.'],['Fictional page three.']]);
  const controller=new AbortController(),pages=[];
  await assert.rejects(parsePdf('fictional.pdf',bytes,undefined,
    {signal:controller.signal,onPage:(n,total)=>{pages.push([n,total]);controller.abort();}}),cancelled);
  assert.deepEqual(pages,[[1,3]]);
});
