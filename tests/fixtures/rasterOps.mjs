/**
 * Test-harness raster operations with no third-party dependency.
 * - decodeGrayJpeg: baseline, single-component (grayscale) JPEG only.
 * - encodePng: 8-bit grayscale PNG via node:zlib.
 * The application itself uses browser canvas; these helpers exist so the
 * benchmark can run in plain Node. Pixels equal the libjpeg decode (tests/ocrDecodeParity.test.mjs).
 */
import {deflateSync,crc32} from 'node:zlib';
const ZZ=[0,1,8,16,9,2,3,10,17,24,32,25,18,11,4,5,12,19,26,33,40,48,41,34,27,20,13,6,7,14,21,28,
 35,42,49,56,57,50,43,36,29,22,15,23,30,37,44,51,58,59,52,45,38,31,39,46,53,60,61,54,47,55,62,63];
/**
 * Integer inverse DCT of libjpeg (jidctint.c, "ISLOW"), the default of Chromium and
 * of the Tesseract core. A float IDCT differs by one gray level on some pixels, and
 * that changes OCR results. CONST_BITS=13, PASS1_BITS=2.
 */
function idct1(v,at,step,shift,out,to){
 const x=k=>v[at+k*step];
 let z2=x(2),z3=x(6),z1=(z2+z3)*4433;
 const e2=z1-z3*15137,e3=z1+z2*6270;
 const e0=(x(0)+x(4))*8192,e1=(x(0)-x(4))*8192;
 const a=e0+e3,d=e0-e3,b=e1+e2,c=e1-e2;
 let t0=x(7),t1=x(5),t2=x(3),t3=x(1);
 z1=t0+t3;z2=t1+t2;z3=t0+t2;let z4=t1+t3;
 const z5=(z3+z4)*9633;
 t0*=2446;t1*=16819;t2*=25172;t3*=12299;
 z1*=-7373;z2*=-20995;z3=z3*-16069+z5;z4=z4*-3196+z5;
 t0+=z1+z3;t1+=z2+z4;t2+=z2+z3;t3+=z1+z4;
 const r=[a+t3,b+t2,c+t1,d+t0,d-t0,c-t1,b-t2,a-t3];
 for(let k=0;k<8;k++)out[to+k*step]=(r[k]+(1<<(shift-1)))>>shift;
}
function buildHuff(counts,symbols){
 const codes=new Map();let code=0,k=0;
 for(let len=1;len<=16;len++){
  for(let i=0;i<counts[len-1];i++)codes.set((len<<16)|code++,symbols[k++]);
  code<<=1;
 }
 return codes;
}
export function decodeGrayJpeg(bytes){
 const b=bytes;let i=2,qt={},ht={},width=0,height=0,comps=0;
 let scanStart=-1,sofTable=0,dcTab=0,acTab=0;
 while(i<b.length){
  if(b[i]!==0xFF){i++;continue;}
  const m=b[i+1];i+=2;
  if(m===0xD8||m===0x01||(m>=0xD0&&m<=0xD7)||m===0xFF)continue;
  const len=(b[i]<<8)|b[i+1];const seg=i+2,end=i+len;
  if(m===0xDB){let p=seg;while(p<end){const pq=b[p]>>4,tq=b[p]&15;p++;
   const t=new Array(64);for(let k=0;k<64;k++){t[ZZ[k]]=pq?((b[p]<<8)|b[p+1]):b[p];p+=pq?2:1;}qt[tq]=t;}}
  else if(m===0xC4){let p=seg;while(p<end){const tc=b[p]>>4,th=b[p]&15;p++;
   const counts=Array.from(b.slice(p,p+16));p+=16;const n=counts.reduce((a,c)=>a+c,0);
   ht[(tc<<4)|th]=buildHuff(counts,Array.from(b.slice(p,p+n)));p+=n;}}
  else if(m===0xC0){height=(b[seg+1]<<8)|b[seg+2];width=(b[seg+3]<<8)|b[seg+4];comps=b[seg+5];
   sofTable=b[seg+8];if(b[seg]!==8||comps!==1)throw Error('Only 8-bit grayscale baseline JPEG');}
  else if(m===0xC2)throw Error('Progressive JPEG unsupported');
  else if(m===0xDA){dcTab=b[seg+2]>>4;acTab=b[seg+2]&15;scanStart=end;break;}
  i=end;
 }
 if(scanStart<0)throw Error('No scan');
 // Unstuff entropy data.
 const data=[];for(let p=scanStart;p<b.length;p++){
  if(b[p]===0xFF){const n=b[p+1];if(n===0)data.push(0xFF),p++;else if(n>=0xD0&&n<=0xD7){p++;}else break;}
  else data.push(b[p]);}
 let bitPos=0;
 const bit=()=>{const v=(data[bitPos>>3]>>(7-(bitPos&7)))&1;bitPos++;return v;};
 const receive=n=>{let v=0;for(let k=0;k<n;k++)v=(v<<1)|bit();return v;};
 const extend=(v,n)=>n&&v<(1<<(n-1))?v-(1<<n)+1:v;
 const dec=tab=>{let code=0;for(let len=1;len<=16;len++){code=(code<<1)|bit();
  const s=tab.get((len<<16)|code);if(s!==undefined)return s;}throw Error('Bad Huffman code');};
 const bw=Math.ceil(width/8),bh=Math.ceil(height/8);
 const out=new Uint8ClampedArray(width*height);let pred=0;
 const tmp=new Int32Array(64),pix=new Int32Array(64);
 const q=qt[sofTable],dcT=ht[dcTab],acT=ht[0x10|acTab];
 for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){
  const blk=new Int32Array(64);
  const t=dec(dcT);pred+=extend(receive(t),t);blk[0]=pred*q[0];
  for(let k=1;k<64;){const rs=dec(acT),r=rs>>4,s=rs&15;
   if(s===0){if(r===15){k+=16;continue;}break;}
   k+=r;if(k>63)break;blk[ZZ[k]]=extend(receive(s),s)*q[ZZ[k]];k++;}
  for(let x=0;x<8;x++)idct1(blk,x,8,11,tmp,x);
  for(let y=0;y<8;y++)idct1(tmp,y*8,1,18,pix,y*8);
  for(let x=0;x<8;x++)for(let y=0;y<8;y++){const px=bx*8+x,py=by*8+y;
   if(px<width&&py<height)out[py*width+px]=pix[y*8+x]+128;}
 }
 return {width,height,gray:out};
}
export function encodePng({width,height,gray}){
 const raw=Buffer.alloc((width+1)*height);
 for(let y=0;y<height;y++){raw[y*(width+1)]=0;Buffer.from(gray.buffer,gray.byteOffset+y*width,width).copy(raw,y*(width+1)+1);}
 const chunk=(type,data)=>{const t=Buffer.from(type);const len=Buffer.alloc(4);len.writeUInt32BE(data.length);
  const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data]))>>>0);return Buffer.concat([len,t,data,crc]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=0;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
