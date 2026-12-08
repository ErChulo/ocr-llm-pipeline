/**
 * Scores app-path captures against authored truth with the frozen scorer.
 * Prints aggregate numbers only (no document content).
 * Usage: node tests/v3-score.mjs SET_DIR CAPTURE_JSON... 
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {scoreDocument,wilson,clusterBootstrap} from './fixtures/associationMetrics.mjs';

const TARGETS=new Set(['date_of_birth','hire_date','service_years']);
const [setDir,...captures]=process.argv.slice(2);
const manifest=JSON.parse(readFileSync(resolve(setDir,'manifest.json'),'utf8'));
const captured=new Map(captures.flatMap(f=>JSON.parse(readFileSync(f,'utf8'))).map(r=>[r.document,r]));
const parse=cells=>{
 const m=cells[0].match(/^(?:(.*): )?(\S+) #(\d+)$/);
 const box=s=>{const [x0,y0,x1,y1]=s.split(',').map(Number);return {x0,y0,x1,y1};};
 return {section:m[1]??null,field:m[2],ordinal:Number(m[3]),valueText:cells[1],confidence:parseFloat(cells[2]),
  syntaxValid:cells[3].startsWith('syntax valid'),valueBox:box(cells[4]),labelBox:box(cells[5]),page:1};
};
const docs=[],unseen={documents:0,drawnValues:0,falseValues:0,acceptedFalseValues:0,documentsWithFalse:0};
const boxes={n:0,inside:0},times=[];
let blanks=0,blanksOk=0,extra=0,importFailed=0,external=0;
for(const e of manifest.documents){
 const run=captured.get(e.document);
 if(!run)throw Error('No capture for a manifest document: incomplete run');
 const truthBytes=readFileSync(resolve(setDir,e.document+'.truth.json'));
 if(createHash('sha256').update(truthBytes).digest('hex')!==e.truthSha256)throw Error('Truth hash mismatch');
 const truth=JSON.parse(truthBytes),all=run.rows.map(parse);
 times.push(run.seconds);if(run.failed)importFailed++;external+=run.external;
 for(const a of all)for(const b of [a.valueBox,a.labelBox]){
  boxes.n++;if(b.x0>=0&&b.y0>=0&&b.x1>b.x0&&b.y1>b.y0&&b.x1<=truth.width&&b.y1<=truth.height)boxes.inside++;
 }
 const preds=all.filter(a=>TARGETS.has(a.field));
 if(e.subset==='unseen'){
  unseen.documents++;unseen.drawnValues+=truth.unseen.length;unseen.falseValues+=preds.length;
  unseen.acceptedFalseValues+=preds.filter(a=>a.syntaxValid).length;if(preds.length)unseen.documentsWithFalse++;
  continue;
 }
 const filtered={...truth,associations:truth.associations.filter(a=>TARGETS.has(a.field))};
 const scored=scoreDocument(filtered,preds);extra+=scored.extraPredictions;
 const items=scored.items.filter(i=>!i.blank);
 blanks+=scored.items.length-items.length;blanksOk+=scored.items.filter(i=>i.outcome==='correct-blank').length;
 // OCR layer: the authored value appears in the app OCR text (each occurrence used once).
 let text=run.text,read=0;
 for(const t of filtered.associations)if(t.value!==null&&text.includes(t.value)){read++;text=text.replace(t.value,'\u0000');}
 docs.push({items,n:items.length,read});
}
const items=docs.flatMap(d=>d.items),n=items.length;
const count=f=>items.filter(f).length;
const rate=(k,m)=>({k,n:m,pct:m?+(100*k/m).toFixed(2):null,wilson95:wilson(k,m).map(v=>v===null?v:+(100*v).toFixed(2))});
const boot=f=>clusterBootstrap(docs.filter(d=>d.n),s=>s.reduce((a,d)=>a+f(d),0)/s.reduce((a,d)=>a+d.n,0)).map(v=>+(100*v).toFixed(2));
const spatial=count(i=>i.spatial),exact=count(i=>i.outcome==='exact');
times.sort((a,b)=>a-b);
const report={documents:manifest.documents.length,supportedDocuments:docs.length,
 ocr:{...rate(docs.reduce((a,d)=>a+d.read,0),n),bootstrap95:boot(d=>d.read)},
 spatial:{...rate(spatial,n),bootstrap95:boot(d=>d.items.filter(i=>i.spatial).length)},
 recognition:rate(exact,spatial),
 endToEndExact:{...rate(exact,n),bootstrap95:boot(d=>d.items.filter(i=>i.outcome==='exact').length)},
 syntax:{validAmongExact:rate(count(i=>i.outcome==='exact'&&i.syntaxValid),exact),acceptedWrongText:count(i=>i.acceptedWrong)},
 outcomes:Object.fromEntries(['exact','recognition-error','wrong-association','missed','ambiguous-duplicate'].map(o=>[o,count(i=>i.outcome===o)])),
 byField:Object.fromEntries([...TARGETS].map(f=>[f,count(i=>i.field===f&&i.spatial)+'/'+count(i=>i.field===f)])),
 blanks:{correct:blanksOk,n:blanks},extraTargetValues:extra,unseen,coordinates:boxes,importFailed,externalRequests:external,
 seconds:{median:times[times.length>>1],max:times.at(-1)}};
mkdirSync('tmp',{recursive:true});
writeFileSync('tmp/v3-score.json',JSON.stringify(report,null,1));
console.log(JSON.stringify(report));
