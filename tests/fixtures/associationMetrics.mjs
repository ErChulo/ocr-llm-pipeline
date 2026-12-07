/**
 * Independent scorer for label-value association benchmarks.
 * Reads authored ground truth only. Never imports extraction code.
 * Separates spatial association errors from character recognition errors.
 */
const area=r=>Math.max(0,r[2]-r[0])*Math.max(0,r[3]-r[1]);
function iou(a,b){
 const i=[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
 const inter=area(i);const u=area(a)+area(b)-inter;
 return u>0?inter/u:0;
}
export const boxArr=b=>[b.x0,b.y0,b.x1,b.y1];
export function scoreDocument(truth,predictions){
 const key=(f,s,o)=>f+'|'+(s??'')+'|'+o;
 const preds=new Map();
 for(const p of predictions){
  const k=key(p.field,p.section,p.ordinal);
  if(!preds.has(k))preds.set(k,[]);preds.get(k).push(p);
 }
 const used=new Set();
 const items=[];
 for(const t of truth.associations){
  const k=key(t.field,t.section,t.ordinal);
  const list=preds.get(k)??[];
  used.add(k);
  const base={document:truth.document,family:truth.family,degradation:truth.degradation,
   field:t.field,critical:!!t.critical,blank:t.value===null};
  if(t.value===null){
   items.push({...base,outcome:list.length?'false-positive-on-blank':'correct-blank'});continue;
  }
  if(!list.length){items.push({...base,outcome:'missed'});continue;}
  if(list.length>1){items.push({...base,outcome:'ambiguous-duplicate'});continue;}
  const p=list[0];
  // Cell identity (frozen before acceptance run): the predicted box covers at least half of
  // the authored value cell, and at least 35% of the predicted box lies inside it, so it
  // cannot span other cells. Tightness (IoU >= 0.5) is reported separately.
  const pb=boxArr(p.valueBox);
  const cell=[t.valueRect[0]-3,t.valueRect[1]-3,t.valueRect[2]+3,t.valueRect[3]+3];
  const tr=t.valueRect;
  const covered=area([Math.max(pb[0],tr[0]),Math.max(pb[1],tr[1]),Math.min(pb[2],tr[2]),Math.min(pb[3],tr[3])]);
  const inside=area([Math.max(pb[0],cell[0]),Math.max(pb[1],cell[1]),Math.min(pb[2],cell[2]),Math.min(pb[3],cell[3])]);
  const spatial=covered/area(tr)>=0.5&&inside/area(pb)>=0.35;
  const tight=iou(pb,t.valueRect)>=0.5;
  const inFrame=p.valueBox.x0>=0&&p.valueBox.y0>=0&&p.valueBox.x1<=truth.width&&
   p.valueBox.y1<=truth.height&&p.page===1&&typeof p.confidence==='number'&&
   typeof p.valueText==='string'&&p.valueText.length>0;
  const textOk=p.valueText===t.value;
  items.push({...base,spatial,tight,textOk,inFrame,syntaxValid:p.syntaxValid,
   acceptedWrong:p.syntaxValid&&!textOk,
   pred:{text:p.valueText,box:boxArr(p.valueBox).map(Math.round)},truthBox:t.valueRect.map(Math.round),truthText:t.value,
   outcome:!spatial?'wrong-association':(textOk?'exact':'recognition-error')});
 }
 let extra=0;
 for(const [k,l] of preds)if(!used.has(k))extra+=l.length;
 return {items,extraPredictions:extra};
}
export function wilson(k,n,z=1.96){
 if(!n)return [null,null];
 const p=k/n,d=1+z*z/n,c=p+z*z/(2*n),m=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n));
 return [(c-m)/d,(c+m)/d];
}
/** Cluster-aware interval: resample whole documents, not single fields. */
export function clusterBootstrap(docs,stat,reps=2000,seed=12345){
 let s=seed;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/2**32;};
 const vals=[];
 for(let r=0;r<reps;r++){
  const sample=[];for(let i=0;i<docs.length;i++)sample.push(docs[Math.floor(rnd()*docs.length)]);
  vals.push(stat(sample));
 }
 vals.sort((a,b)=>a-b);
 return [vals[Math.floor(reps*0.025)],vals[Math.floor(reps*0.975)]];
}
