import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findUnreadInk} from '../src/ocrUnreadInk.ts';
import {lostRows} from '../src/ocrAssociationRun.ts';

const W=200,H=300,PITCH=50,TEXT=16;
const cell=(ordinal,x0,field)=>({page:1,field,section:null,ordinal,valueText:'1',confidence:96,labelText:'L',
  relation:'table-cell',syntaxValid:true,labelBox:{x0,y0:0,x1:x0+40,y1:10},
  valueBox:{x0,y0:20+ordinal*PITCH,x1:x0+40,y1:20+ordinal*PITCH+TEXT}});
const rows=ords=>ords.flatMap(o=>[cell(o,20,'a'),cell(o,120,'b')]);
const boxOf=a=>a.valueBox;
/** White page with ink bars of TEXT height at the given row indices, in both columns. */
function page(inkRows){
  const gray=new Uint8ClampedArray(W*H).fill(255);
  for(const o of inkRows)for(let y=20+o*PITCH;y<20+o*PITCH+TEXT;y++)
    for(const x0 of [20,120])for(let x=x0;x<x0+40;x++)gray[y*W+x]=0;
  return {width:W,height:H,gray};
}
test('unread ink: a lost trailing row is reported below the last detected row',()=>{
  const a=rows([0,1,2]);
  const r=findUnreadInk({ink:page([0,1,2,3]),boxes:a.map(boxOf),associations:a,turn:0});
  assert.equal(r.length,1);
  assert.equal(r[0].afterOrdinal,2);
  assert.equal(r[0].box.y0,20+3*PITCH);
});
test('unread ink: a lost row inside the table is reported after the row above it',()=>{
  const a=rows([0,1,3]);
  const r=findUnreadInk({ink:page([0,1,2,3]),boxes:a.map(boxOf),associations:a,turn:0});
  assert.deepEqual(r.map(x=>x.afterOrdinal),[1]);
});
test('unread ink: no false flag when every inked row has a detected word',()=>{
  const a=rows([0,1,2,3]);
  assert.deepEqual(findUnreadInk({ink:page([0,1,2,3]),boxes:a.map(boxOf),associations:a,turn:0}),[]);
});
test('unread ink: ink shorter than the median word height is ignored',()=>{
  const a=rows([0,1,2]),ink=page([0,1,2]);
  for(let y=20+3*PITCH;y<20+3*PITCH+TEXT/2;y++)for(let x=20;x<60;x++)ink.gray[y*W+x]=0;
  assert.deepEqual(findUnreadInk({ink,boxes:a.map(boxOf),associations:a,turn:0}),[]);
});
test('unread ink: a detected noise word over the row suppresses the flag',()=>{
  const a=rows([0,1,2]);
  const noise=[25,125].map(x0=>({x0,y0:20+3*PITCH+2,x1:x0+25,y1:20+3*PITCH+10}));
  assert.deepEqual(findUnreadInk({ink:page([0,1,2,3]),boxes:[...a.map(boxOf),...noise],associations:a,turn:0}),[]);
  // A column with no word over the ink is still reported.
  assert.equal(findUnreadInk({ink:page([0,1,2,3]),boxes:[...a.map(boxOf),noise[0]],associations:a,turn:0}).length,1);
});
test('unread ink: ink above the first row is not a lost row',()=>{
  const a=rows([1,2,3]);
  assert.deepEqual(findUnreadInk({ink:page([0,1,2,3]),boxes:a.map(boxOf),associations:a,turn:0}),[]);
});
test('lost rows: a gap above 1.5 times the median pitch reports the missing count',()=>{
  assert.deepEqual(lostRows({turn:0,associations:rows([0,1,2,4])}),[{section:null,after:2,count:1}]);
  assert.deepEqual(lostRows({turn:0,associations:rows([0,1,2,3])}),[]);
});
test('lost rows: fewer than three rows give no pitch and no flag',()=>{
  assert.deepEqual(lostRows({turn:0,associations:rows([0,4])}),[]);
});
