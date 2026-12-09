/**
 * Unread ink: dark marks inside a table column that no OCR word covers.
 * A table row the engine lost whole leaves ink and no word. Pure raster logic, no DOM.
 * Boxes are in ORIGINAL image pixels. `ink` is an enhanced raster of the same frame.
 */
import type {Association} from './ocrAssociate.ts';
import type {MeasuredRasterBox as Box} from './ocrSpatial.ts';
import {INK_BELOW} from './ocrPreprocess.ts';

export type UnreadInk={section:string|null;afterOrdinal:number;box:Box};
type Gray={width:number;height:number;gray:Uint8ClampedArray};
const median=(a:number[])=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};

export function findUnreadInk(args:{ink:Gray;boxes:readonly Box[];associations:readonly Association[];
  turn:number|null}):UnreadInk[]{
  const {ink,boxes}=args;
  const cells=args.associations.filter(a=>a.relation==='table-cell');
  if(!cells.length||!boxes.length)return [];
  const alongY=args.turn!==90&&args.turn!==270;
  const lo=(b:Box)=>alongY?b.y0:b.x0,hi=(b:Box)=>alongY?b.y1:b.x1;
  const cLo=(b:Box)=>alongY?b.x0:b.y0,cHi=(b:Box)=>alongY?b.x1:b.y1;
  // `boxes` holds P: only words with value syntax (a digit). Noise boxes do not set the row height or hide a band.
  const bodyH=median(boxes.map(b=>hi(b)-lo(b)));
  // Rows by section and ordinal, with their extent along the row axis.
  const rows=new Map<string,{section:string|null;ordinal:number;lo:number;hi:number}>();
  for(const a of cells){
    const key=(a.section??'')+'|'+a.ordinal,r=rows.get(key);
    const b=a.valueBox;
    if(!r)rows.set(key,{section:a.section,ordinal:a.ordinal,lo:lo(b),hi:hi(b)});
    else{r.lo=Math.min(r.lo,lo(b));r.hi=Math.max(r.hi,hi(b));}
  }
  const ordered=[...rows.values()].sort((x,y)=>x.ordinal-y.ordinal);
  const centre=(r:{lo:number;hi:number})=>(r.lo+r.hi)/2;
  const first=ordered[0],last=ordered[ordered.length-1];
  // Reading direction along the axis: towards the later ordinals. One row: top to bottom,
  // except a page turned 180 degrees.
  const forward=ordered.length>1?centre(last)>centre(first):args.turn!==180;
  const length=alongY?ink.height:ink.width,across=alongY?ink.width:ink.height;
  const at=(a:number,c:number)=>alongY?ink.gray[a*ink.width+c]:ink.gray[c*ink.width+a];
  // The first row ends where its words end.
  const firstEnd=forward?first.hi:first.lo;
  const bands:{lo:number;hi:number;c0:number;c1:number}[]=[];
  for(const field of new Set(cells.map(a=>a.field))){
    const vs=cells.filter(a=>a.field===field).map(a=>a.valueBox);
    const c0=Math.max(0,Math.floor(Math.min(...vs.map(cLo)))),c1=Math.min(across,Math.ceil(Math.max(...vs.map(cHi))));
    if(c1<=c0)continue;
    const inColumn=boxes.filter(b=>cHi(b)>c0&&cLo(b)<c1);
    let start=-1;
    for(let a=0;a<=length;a++){
      let inked=false;
      if(a<length)for(let c=c0;c<c1&&!inked;c++)inked=at(a,c)<INK_BELOW;
      if(inked){if(start<0)start=a;continue;}
      if(start<0)continue;
      const b={lo:start,hi:a};start=-1;
      if(b.hi-b.lo<bodyH)continue;
      if(forward?b.lo<firstEnd:b.hi>firstEnd)continue;
      if(inColumn.some(w=>hi(w)>b.lo&&lo(w)<b.hi))continue;
      bands.push({...b,c0,c1});
    }
  }
  // Bands of different columns that share rows are one lost row.
  bands.sort((x,y)=>x.lo-y.lo);
  const merged:typeof bands=[];
  for(const b of bands){
    const m=merged[merged.length-1];
    if(m&&b.lo<m.hi){m.hi=Math.max(m.hi,b.hi);m.c0=Math.min(m.c0,b.c0);m.c1=Math.max(m.c1,b.c1);}
    else merged.push({...b});
  }
  return merged.map(b=>{
    // The nearest detected row before the band, in reading order.
    const before=ordered.filter(r=>forward?centre(r)<=b.lo:centre(r)>=b.hi);
    const prev=before[before.length-1];
    const box=alongY?{x0:b.c0,y0:b.lo,x1:b.c1,y1:b.hi}:{x0:b.lo,y0:b.c0,x1:b.hi,y1:b.c1};
    return {section:prev?.section??first.section,afterOrdinal:prev?.ordinal??first.ordinal,box};
  });
}
