/**
 * Label-value spatial association benchmark over committed synthetic fixtures.
 * Usage: node --experimental-strip-types tests/association-benchmark.mjs SPLIT [--no-orient]
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createWorker,OEM} from 'tesseract.js';
import {measuredTesseractWords} from '../src/ocrWords.ts';
import {associateLabelValues,PENSION_FIELDS} from '../src/ocrAssociate.ts';
import {recognizeAssociations,jpegSize} from '../src/ocrRecognize.ts';
import {decodeGrayJpeg,encodePng} from './fixtures/rasterOps.mjs';
import {rotateQuarter,scaleBilinear,enhance} from '../src/ocrPreprocess.ts';
import {scoreDocument,wilson,clusterBootstrap} from './fixtures/associationMetrics.mjs';

const split=process.argv[2]||'dev';
const dir=resolve('bench/ocr-spatial',split);
const manifest=JSON.parse(readFileSync(resolve(dir,'manifest.json'),'utf8'));
const worker=await createWorker('eng',OEM.LSTM_ONLY,{
 langPath:resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int'),cacheMethod:'none',gzip:true
});
const imageOps={decode:b=>decodeGrayJpeg(Buffer.from(b)),encode:r=>encodePng(r),rotate:rotateQuarter,scale:scaleBilinear,enhance};
const all=[],docs=[];
// Coordinate integrity, independent of the scorer: every returned box (value and label,
// matched or extra) must lie inside the frame read from the ORIGINAL JPEG header.
const coordinates={boxes:0,inside:0,byDegradation:{},outside:[]};
const checkBoxes=(document,degradation,frame,associations)=>{
 const d=coordinates.byDegradation[degradation]??={boxes:0,inside:0};
 for(const a of associations)for(const [kind,b] of [['value',a.valueBox],['label',a.labelBox]]){
  const ok=[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)&&b.x0>=0&&b.y0>=0&&b.x1>b.x0&&b.y1>b.y0&&b.x1<=frame.width&&b.y1<=frame.height;
  coordinates.boxes++;d.boxes++;
  if(ok){coordinates.inside++;d.inside++;}else coordinates.outside.push({document,field:a.field,kind,box:b,frame});
 }
};
for(const entry of manifest.documents){
 const bytes=readFileSync(resolve(dir,entry.image));
 if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Fixture hash mismatch '+entry.image);
 const truthBytes=readFileSync(resolve(dir,entry.document+'.truth.json'));
 if(createHash('sha256').update(truthBytes).digest('hex')!==entry.truthSha256)throw Error('Truth hash mismatch '+entry.document);
 const truth=JSON.parse(truthBytes);
 const result=await recognizeAssociations({worker,jpeg:bytes,page:1,config:PENSION_FIELDS,
  orient:!process.argv.includes('--no-orient'),imageOps,measuredTesseractWords});
 checkBoxes(entry.document,truth.degradation,jpegSize(bytes),result.associations);
 const scored=scoreDocument(truth,result.associations);
 docs.push({document:entry.document,family:truth.family,degradation:truth.degradation,
  turn:result.turn,passes:result.passes,reason:result.reason,extra:scored.extraPredictions,n:scored.items.length,
  items:scored.items});
 all.push(...scored.items);
}
await worker.terminate();
const by=(items,f)=>{const m={};for(const i of items){const k=f(i);(m[k]??={items:[]}).items.push(i);}return m;};
const summarize=items=>{
 const n=items.length;
 const c=o=>items.filter(i=>i.outcome===o).length;
 const spatial=items.filter(i=>i.spatial||i.outcome==='correct-blank').length;
 const exact=items.filter(i=>i.outcome==='exact'||i.outcome==='correct-blank').length;
 const [lo,hi]=wilson(spatial,n);
 return {n,spatialCorrect:spatial,exactCorrect:exact,recognitionErrors:c('recognition-error'),
  wrongAssociation:c('wrong-association'),missed:c('missed'),falsePositiveOnBlank:c('false-positive-on-blank'),
  ambiguousDuplicate:c('ambiguous-duplicate'),
  tight:items.filter(i=>i.tight).length,
  acceptedWrongText:items.filter(i=>i.acceptedWrong).length,
  spatialAccuracy:n?spatial/n:null,exactAccuracy:n?exact/n:null,wilson95:[lo,hi]};
};
const docSpatial=sample=>{let k=0,n=0;for(const d of sample){k+=d.items.filter(i=>i.spatial||i.outcome==='correct-blank').length;n+=d.n;}return k/n;};
const overall=summarize(all);
overall.clusterBootstrap95=clusterBootstrap(docs,docSpatial);
const critical=summarize(all.filter(i=>i.critical));
const extra=docs.reduce((s,d)=>s+d.extra,0);
const report={split,documents:docs.length,associations:all.length,overall,critical,extraPredictions:extra,coordinates,
 byFamily:Object.fromEntries(Object.entries(by(all,i=>i.family)).map(([k,v])=>[k,summarize(v.items)])),
 byDegradation:Object.fromEntries(Object.entries(by(all,i=>i.degradation)).map(([k,v])=>[k,summarize(v.items)])),
 byField:Object.fromEntries(Object.entries(by(all,i=>i.field)).map(([k,v])=>[k,summarize(v.items)])),
 failures:all.filter(i=>!(i.outcome==='exact'||i.outcome==='correct-blank')).map(i=>({d:i.document,fam:i.family,deg:i.degradation,f:i.field,o:i.outcome,pred:i.pred,truthBox:i.truthBox,truthText:i.truthText})),
 documentsDetail:docs.map(d=>({document:d.document,turn:d.turn,reason:d.reason,extra:d.extra,passes:d.passes}))};
mkdirSync('tmp',{recursive:true});
writeFileSync(`tmp/association-${split}.json`,JSON.stringify(report,null,1));
const f=x=>x==null?'n/a':(100*x).toFixed(2)+'%';
console.log(`split=${split} docs=${docs.length} assoc=${all.length}`);
console.log(`spatial=${f(overall.spatialAccuracy)} exact=${f(overall.exactAccuracy)} critical-spatial=${f(critical.spatialAccuracy)} critical-exact=${f(critical.exactAccuracy)} extra=${extra}`);
console.log(`boxes-in-original-frame=${coordinates.inside}/${coordinates.boxes} accepted-wrong-text=${overall.acceptedWrongText} wrong-assoc=${overall.wrongAssociation} missed=${overall.missed} spatial=${overall.spatialCorrect}/${overall.n} exact=${overall.exactCorrect}/${overall.n} critical-spatial=${critical.spatialCorrect}/${critical.n}`);
for(const [k,v] of Object.entries(report.byDegradation))console.log('deg',k.padEnd(10),f(v.spatialAccuracy),f(v.exactAccuracy),'n='+v.n);
for(const [k,v] of Object.entries(report.byFamily))console.log('fam',k.padEnd(18),f(v.spatialAccuracy),f(v.exactAccuracy),'n='+v.n);
