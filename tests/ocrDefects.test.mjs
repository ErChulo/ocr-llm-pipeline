// Regression tests for generic table, key-value and label re-read behaviour. Synthetic geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {associateLabelValues,PENSION_FIELDS} from '../src/ocrAssociate.ts';
import {recognizeAssociations} from '../src/ocrRecognize.ts';
import {scaleBilinear} from '../src/ocrPreprocess.ts';

const word=(text,x,y,confidence=95,width=text.length*11)=>({text,confidence,bbox:{x0:x,y0:y,x1:x+width,y1:y+20}});
const associate=words=>associateLabelValues({page:1,imageWidth:1200,imageHeight:800,words,config:PENSION_FIELDS}).associations;

test('a row with blank known cells keeps its ordinal when an unknown column holds a value',()=>{
 const found=associate([
  word('Sponsor',50,100),word('DOB',300,100),word('Monthly',700,100),word('Benefit',785,100),
  word('02/03/1961',300,160),word('$1,111.11',700,160),
  word('04/05/2031',50,220),
  word('06/07/1972',300,280),word('$2,222.22',700,280)
 ]);
 assert.deepEqual(found.filter(a=>a.field==='date_of_birth').map(a=>[a.ordinal,a.valueText]),
  [[0,'02/03/1961'],[2,'06/07/1972']]);
 assert.deepEqual(found.map(a=>a.ordinal),[0,0,2,2]);
});

test('a short unreadable mark does not replace the longer value to its right',()=>{
 const [a]=associate([word('DOB:',50,100),word('71',250,100,20),word('02/0311961',500,100,25)]);
 assert.equal(a.valueText,'02/0311961');
 assert.equal(a.syntaxValid,false);
 assert.equal(a.valueBox.x0,500);
});

// Fake worker: the full page reads one label as garbage. A close-up crop reads `closeUp`.
const run=async(closeUp,confidence=95)=>{
 const page={width:1200,height:800,gray:new Uint8ClampedArray(1200*800).fill(255)};
 const worker={recognize:async r=>({data:{confidence:90,blocks:r.width===page.width?
  [word('xq]:',50,100,0,50),word('02/03/1961',300,100),word('Status:',50,200),word('Active',300,200),
   word('NRA:',50,300),word('65',300,300)]:
  [{text:closeUp,confidence,bbox:{x0:0,y0:0,x1:r.width,y1:r.height}}]}})};
 const imageOps={decode:r=>r,encode:r=>r,rotate:r=>r,scale:scaleBilinear,enhance:r=>r};
 return (await recognizeAssociations({worker,jpeg:page,page:1,config:PENSION_FIELDS,orient:false,imageOps,
  measuredTesseractWords:blocks=>blocks})).associations;
};
test('an unreadable label is recovered by a confident close-up read, box unchanged',async()=>{
 const dob=(await run('DOB:')).find(a=>a.field==='date_of_birth');
 assert.equal(dob.valueText,'02/03/1961');
 assert.deepEqual(dob.labelBox,{x0:50,y0:100,x1:100,y1:120});
});
test('a close-up read that is weak or not a listed label yields no column',async()=>{
 for(const [text,confidence] of [['DOB:',50],['DOD:',95],['DQB',95]])
  assert.equal((await run(text,confidence)).some(a=>a.field==='date_of_birth'),false,text);
});
