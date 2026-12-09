import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createWorker,OEM} from 'tesseract.js';
import {associateRaster,encodeGrayPng,grayFromRgba,failedAssociations,notFoundLabels,notFoundRows,parseRequestedLabels,unrequestedPage} from '../src/ocrAssociationRun.ts';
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

test('requested labels are parsed, and every one without a value is reported, also on a failed page',()=>{
  assert.deepEqual(parseRequestedLabels(' DOB, Date of Hire\nDOB:;\n\n'),['DOB','Date of Hire']);
  assert.deepEqual(parseRequestedLabels('  '),[]);
  const failed=failedAssociations(1,10,10,['DOB','Date of Hire']);
  assert.deepEqual(notFoundLabels(failed),['DOB','Date of Hire']);
  assert.deepEqual(notFoundLabels({...failed,associations:[{labelText:'DOB:'}]}),['Date of Hire']);
  assert.deepEqual(notFoundLabels(failedAssociations(1,10,10)),[]);
});
test('pass selection ignores the requested labels',async()=>{
  const make=(text,x,y)=>({text,confidence:95,bbox:{x0:x,y0:y,x1:x+text.length*10,y1:y+20}});
  const words=[make('DOB:',100,100),make('01/02/1960',400,100),make('Status:',100,300),make('Active',400,300),
    make('Age:',100,500),make('61',400,500)];
  const blank={width:1200,height:1200,gray:new Uint8ClampedArray(1200*1200).fill(255)};
  let reads=0;
  const worker={recognize:async()=>{reads++;return {data:{confidence:95,blocks:[]}};}};
  const result=await recognizeAssociations({worker,jpeg:encodeGrayPng(blank),page:1,config:PENSION_FIELDS,orient:true,
    imageOps:{decode:()=>blank,encode:encodeGrayPng,rotate:rotateQuarter,scale:scaleBilinear,enhance},
    measuredTesseractWords:()=>words,requestedLabels:['Hire Date']});
  assert.equal(reads,1);
  assert.equal(result.passes[0].count,3);
  assert.deepEqual([result.status,result.reason,result.turn,result.associations.length],['abstain','no-requested-label-value',0,0]);
});
test('a ruled page where every orientation fails is read again without rules, in original coordinates',async()=>{
  const make=(text,x,y)=>({text,confidence:95,bbox:{x0:x,y0:y,x1:x+text.length*10,y1:y+20}});
  const words=[make('DOB:',100,100),make('01/02/1960',400,100),make('Status:',100,300),make('Active',400,300),
    make('Age:',100,500),make('61',400,500)];
  const page=ruled=>{const gray=new Uint8ClampedArray(1200*1100).fill(255);
    if(ruled)gray.fill(0,1200*200,1200*201);return {width:1200,height:1100,gray};};
  const go=async(source,requestedLabels=['DOB'])=>{
    let image=source;
    const worker={recognize:async()=>({data:{confidence:95,
      blocks:!image.turn&&image.gray.every(v=>v===255)?words:[]}})};
    return recognizeAssociations({worker,jpeg:encodeGrayPng(source),page:1,config:PENSION_FIELDS,orient:true,
      imageOps:{decode:()=>source,encode:r=>{image=r;return new Uint8Array(1);},
        rotate:(r,turn)=>({...rotateQuarter(r,turn),turn}),scale:scaleBilinear,enhance},
      measuredTesseractWords:b=>b,requestedLabels});
  };
  const result=await go(page(true));
  assert.deepEqual([result.status,result.reason,result.turn],['associations','unique-measured-orientation-without-rules',0]);
  assert.deepEqual(result.associations[0].valueBox,{x0:400,y0:100,x1:500,y1:120});
  assert.equal(result.passes.filter(p=>p.unruled).length,4);
  const unfiltered=await go(page(true),[]);
  assert.equal(unfiltered.reason,'no-orientation-reached-minimum-associations');
  assert.equal(unfiltered.passes.filter(p=>p.unruled).length,0);
  const plain=page(false);plain.gray[0]=0;
  const none=await go(plain);
  assert.equal(none.reason,'no-orientation-reached-minimum-associations');
  assert.equal(none.passes.filter(p=>p.unruled).length,0);
});

test('not found is reported once per field, and either wording of a field satisfies it',()=>{
  const page=(labels,...seen)=>({...failedAssociations(1,10,10,labels),associations:seen.map(labelText=>({labelText}))});
  for(const seen of ['DOB:','Date of Birth']){
    assert.deepEqual(notFoundLabels(page(['DOB','Date of Birth'],seen)),[]);
    assert.deepEqual(notFoundLabels(page(['Date of Birth'],seen)),[]);
  }
  assert.deepEqual(notFoundLabels(page(['Date of Birth','DOB'])),['Date of Birth']);
  assert.deepEqual(notFoundLabels(page(['Hire Date','Date of Hire'])),['Hire Date','Date of Hire']);
  for(const [seen,asked] of [['Date of Death','Date of Birth'],['Date of Rehire','Date of Hire'],
    ['Date Hired','Date of Hire'],['Hire Date','Date of Hire'],['Birth Date','Date of Birth'],['Benefit Service','Credited Service'],
    ['Years of Service','Credited Service'],['Spouse DOB','DOB'],['Date of Hire','Date of Birth']])
    assert.deepEqual(notFoundLabels(page([asked],seen)),[asked],seen+' / '+asked);
});
test('the app path reads a requested field under its other wording',async()=>{
  const make=(text,x,y)=>({text,confidence:95,bbox:{x0:x,y0:y,x1:x+text.length*10,y1:y+20}});
  const words=[make('DOB:',100,100),make('01/02/1960',400,100),make('Status:',100,300),make('Active',400,300),
    make('Age:',100,500),make('61',400,500)];
  const raster={width:1200,height:1200,gray:new Uint8ClampedArray(1200*1200).fill(255)};
  const blocks=[{paragraphs:[{lines:words.map(w=>({words:[w]}))}]}];
  const worker={recognize:async()=>({data:{confidence:95,blocks}})};
  const result=await associateRaster(worker,raster,1,['Date of Birth']);
  assert.deepEqual(result.associations.map(a=>[a.labelText,a.valueText]),[['DOB:','01/02/1960']]);
  assert.deepEqual(result.requestedLabels,['Date of Birth']);
  assert.deepEqual(notFoundLabels(result),[]);
});
test('no requested label means no value at the app boundary, with a message to the user',()=>{
  for(const labels of [undefined,[],['  ',':']]){
    const result=unrequestedPage(2,10,20,labels);
    assert.deepEqual([result.status,result.reason,result.associations,result.page],['abstain','no-requested-labels',[],2]);
    assert.deepEqual(notFoundLabels(result),[]);
  }
  assert.equal(unrequestedPage(1,10,10,['DOB']),null);
  const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
  assert.match(read('../src/ocr.ts'),/if\(unrequested\)return unrequested;/);
  assert.match(read('../src/OcrAssociationReview.tsx'),/No labels requested\./);
});
test('text-layer imports emit no label-value candidate, with or without requested labels',async()=>{
  const {importFile}=await import('../src/pipeline.ts');
  for(const requestedLabels of [undefined,['DOB']]){
    const {documents}=await importFile(new File(['DOB,01/02/1960\n'],'a.csv'),{requestedLabels});
    assert.ok(documents[0].records.length);
    assert.ok(documents[0].records.every(r=>!r.ocrAssociations));
  }
});

test('a requested table value with no result is reported as not found, by row, in the review view',()=>{
  const a=(field,labelText,ordinal)=>({field,labelText,ordinal,section:null});
  const page={...failedAssociations(1,10,10,['Date of Birth','Date of Hire']),associations:[
    a('date_of_birth','Date of Birth',0),a('date_of_birth','Date of Birth',1),a('date_of_birth','Date of Birth',2),
    a('hire_date','Date of Hire',0),a('hire_date','Date of Hire',2)]};
  assert.deepEqual(notFoundRows(page),[{label:'Date of Hire',section:null,ordinal:1}]);
  // whole label absent: page-level rule; no gap: no row entry
  assert.deepEqual(notFoundLabels({...page,requestedLabels:['Date of Birth','Date of Hire','Credited Service']}),['Credited Service']);
  assert.deepEqual(notFoundRows({...page,associations:page.associations.filter(x=>x.ordinal!==1)}).map(x=>x.ordinal),[1,1]);
  assert.deepEqual(notFoundRows({...page,associations:page.associations.filter(x=>x.ordinal===0)}),[]);
  assert.deepEqual(notFoundRows(failedAssociations(1,10,10,['DOB'])),[]);
  const view=read('../src/OcrAssociationReview.tsx');
  assert.match(view,/Field not found:/);
  assert.match(view,/Value not found:/);
});
