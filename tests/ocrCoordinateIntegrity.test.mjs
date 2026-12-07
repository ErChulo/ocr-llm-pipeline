// Boxes returned by recognizeAssociations must be in ORIGINAL image pixels for every
// quarter turn and re-read scale. The fake OCR worker measures painted rectangles in
// whatever raster it is given, so the real rotate/scale code and inverse mapping run.
import test from 'node:test';
import assert from 'node:assert/strict';
import {recognizeAssociations} from '../src/ocrRecognize.ts';
import {associateLabelValues,PENSION_FIELDS} from '../src/ocrAssociate.ts';
import {rotateQuarter,scaleBilinear} from '../src/ocrPreprocess.ts';

const W=600,H=400;
const WORDS=[ // text, gray level, x, y, width, height (upright layout, touching the frame edges)
 ['DOB:',10,0,0,60,24],['01/02/1960',40,300,0,120,24],
 ['Status:',70,0,180,80,24],['Active',100,300,180,80,24],
 ['NRA:',130,0,376,60,24],['65',160,570,376,30,24]
];
const upright=()=>{
 const gray=new Uint8ClampedArray(W*H).fill(255);
 for(const [,level,x,y,w,h] of WORDS)for(let j=y;j<y+h;j++)gray.fill(level,j*W+x,j*W+x+w);
 return {width:W,height:H,gray};
};
function measure(r,level){
 let x0=Infinity,y0=Infinity,x1=-1,y1=-1;
 for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++)if(r.gray[y*r.width+x]===level){
  x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+1);y1=Math.max(y1,y+1);}
 return {x0,y0,x1,y1};
}
const worker={recognize:async r=>{
 const words=WORDS.map(([text,level])=>({text,confidence:95,bbox:measure(r,level)}));
 const [a,b,c]=words.map(w=>w.bbox);
 const isUpright=a.x1<=b.x0&&a.y1<=c.y0&&a.x1-a.x0>a.y1-a.y0;
 // Prefer the 2x re-read so its inverse mapping is the one under test.
 return {data:{confidence:r.width*r.height>W*H*2?96:90,blocks:isUpright?words:[]}};
}};
const ops=(extra=1)=>({decode:r=>r,encode:r=>r,rotate:rotateQuarter,
 scale:(r,k)=>scaleBilinearExact(r,k*extra),enhance:r=>r});
// Nearest-neighbour keeps gray levels measurable; geometry matches scaleBilinear.
function scaleBilinearExact(r,k){
 const out=scaleBilinear(r,k);
 for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++)
  out.gray[y*out.width+x]=r.gray[Math.min(r.height-1,Math.floor(y/k))*r.width+Math.min(r.width-1,Math.floor(x/k))];
 return out;
}
const inside=(b,f)=>b.x0>=0&&b.y0>=0&&b.x1>b.x0&&b.y1>b.y0&&b.x1<=f.width&&b.y1<=f.height;

for(const turn of [0,90,180,270])test(`boxes map to the original frame, source turned ${turn}, 2x re-read`,async()=>{
 const source=rotateQuarter(upright(),(360-turn)%360);
 const result=await recognizeAssociations({worker,jpeg:source,page:1,config:PENSION_FIELDS,orient:true,
  imageOps:ops(),measuredTesseractWords:blocks=>blocks});
 assert.equal(result.turn,turn);
 assert.equal(result.scale,2);
 assert.equal(result.associations.length,3);
 for(const a of result.associations){
  for(const box of [a.valueBox,a.labelBox])assert.ok(inside(box,source),JSON.stringify(box));
  const level=WORDS.find(w=>w[0]===a.valueText)[1];
  assert.deepEqual(a.valueBox,measure(source,level));
 }
});

for(const slope of [-0.03,0.03])test(`deskew (slope ${slope}) returns the measured, unsheared boxes`,()=>{
 const words=[];
 for(let row=0;row<8;row++)for(const [text,x] of [['Status:',20],['Active',300],['filler',600],['filler',900]]){
  const y=Math.round(60+row*60+slope*x);
  words.push({text,confidence:95,bbox:{x0:x,y0:y,x1:x+90,y1:y+20}});
 }
 const r=associateLabelValues({page:1,imageWidth:1100,imageHeight:600,words,config:PENSION_FIELDS});
 assert.ok(r.associations.length>0);
 for(const a of r.associations)for(const box of [a.valueBox,a.labelBox])
  assert.ok(words.some(w=>JSON.stringify(w.bbox)===JSON.stringify(box)));
});
