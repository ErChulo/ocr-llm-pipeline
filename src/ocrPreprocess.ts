/**
 * Pure grayscale raster preprocessing. No DOM, no dependency.
 * Geometry-changing steps (rotate, scale) have exact inverse box mappings
 * applied by the caller, so original page coordinates are preserved.
 * `enhance` keeps pixel geometry unchanged (same width and height).
 */
export type Gray={width:number;height:number;gray:Uint8ClampedArray};
export function rotateQuarter({width:w,height:h,gray}:Gray,turn:0|90|180|270):Gray{
  const swap=turn===90||turn===270,W=swap?h:w,H=swap?w:h,o=new Uint8ClampedArray(W*H);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let nx=x,ny=y;
    if(turn===90){nx=y;ny=w-1-x;}else if(turn===180){nx=w-1-x;ny=h-1-y;}else if(turn===270){nx=h-1-y;ny=x;}
    o[ny*W+nx]=gray[y*w+x];
  }
  return {width:W,height:H,gray:o};
}
export function scaleBilinear({width:w,height:h,gray}:Gray,k:number):Gray{
  const W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k)),o=new Uint8ClampedArray(W*H);
  for(let y=0;y<H;y++){
    const fy=Math.min(h-1,Math.max(0,(y+0.5)/k-0.5)),y0=Math.floor(fy),y1=Math.min(h-1,y0+1),ty=fy-y0;
    for(let x=0;x<W;x++){
      const fx=Math.min(w-1,Math.max(0,(x+0.5)/k-0.5)),x0=Math.floor(fx),x1=Math.min(w-1,x0+1),tx=fx-x0;
      const a=gray[y0*w+x0]*(1-tx)+gray[y0*w+x1]*tx,c=gray[y1*w+x0]*(1-tx)+gray[y1*w+x1]*tx;
      o[y*W+x]=a*(1-ty)+c*ty;
    }
  }
  return {width:W,height:H,gray:o};
}
/** Darken mid tones so a faint small mark (a decimal point) survives binarisation. */
export function darken({width,height,gray}:Gray):Gray{
  return {width,height,gray:gray.map(v=>Math.round(255*(v/255)**2))};
}
/** Margin of the crop's own paper tone (80th percentile) around a close-up read. */
export function addMargin({width:w,height:h,gray}:Gray,margin:number):Gray{
  const paper=gray.slice().sort()[Math.floor(gray.length*0.8)],width=w+2*margin,height=h+2*margin;
  const out=new Uint8ClampedArray(width*height).fill(paper);
  for(let y=0;y<h;y++)out.set(gray.subarray(y*w,(y+1)*w),(y+margin)*width+margin);
  return {width,height,gray:out};
}
/** 3x3 median removes isolated speckle; local-mean threshold removes background tone. */
/** Paint over long thin dark horizontal or vertical runs (table rules). Text strokes are short. */
export function removeRules({width:w,height:h,gray}:Gray,minRun=120,maxThickness=5,darkBelow=170):Gray{
  const out=new Uint8ClampedArray(gray);
  const dark=(x:number,y:number)=>gray[y*w+x]<darkBelow;
  for(let y=0;y<h;y++){let x=0;while(x<w){
    if(!dark(x,y)){x++;continue;}
    let e=x;while(e<w&&dark(e,y))e++;
    if(e-x>=minRun){
      // Confirm thin: pixels maxThickness+1 above and below are mostly light.
      const t=maxThickness+1;let light=0,n=0;
      for(let xx=x;xx<e;xx+=4){n++;if((y-t<0||!dark(xx,y-t))&&(y+t>=h||!dark(xx,y+t)))light++;}
      if(light/n>0.8)for(let xx=x;xx<e;xx++)out[y*w+xx]=255;
    }
    x=e;}}
  for(let x=0;x<w;x++){let y=0;while(y<h){
    if(!dark(x,y)){y++;continue;}
    let e=y;while(e<h&&dark(x,e))e++;
    if(e-y>=minRun){
      const t=maxThickness+1;let light=0,n=0;
      for(let yy=y;yy<e;yy+=4){n++;if((x-t<0||!dark(x-t,yy))&&(x+t>=w||!dark(x+t,yy)))light++;}
      if(light/n>0.8)for(let yy=y;yy<e;yy++)out[yy*w+x]=255;
    }
    y=e;}}
  return {width:w,height:h,gray:out};
}
export function enhance(input:Gray,window=41,bias=14):Gray{
  const {width:w,height:h,gray}=removeRules(input);
  const med=new Uint8ClampedArray(w*h),buf=new Array<number>(9);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let n=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const yy=Math.min(h-1,Math.max(0,y+dy)),xx=Math.min(w-1,Math.max(0,x+dx));
      buf[n++]=gray[yy*w+xx];
    }
    buf.sort((a,b)=>a-b);med[y*w+x]=buf[4];
  }
  // Integral image for a fast local mean.
  const I=new Float64Array((w+1)*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=med[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+row;}}
  const r=window>>1,out=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const x0=Math.max(0,x-r),y0=Math.max(0,y-r),x1=Math.min(w,x+r+1),y1=Math.min(h,y+r+1);
    const sum=I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0];
    const mean=sum/((x1-x0)*(y1-y0));
    // Soft normalization keeps anti-aliased strokes, which the OCR engine prefers over hard thresholds.
    const norm=med[y*w+x]/Math.max(1,mean);
    out[y*w+x]=Math.max(0,Math.min(255,((norm-(1-bias/100*4))/(bias/100*4))*255));
  }
  return removeSpecks({width:w,height:h,gray:out});
}
/** A pixel of an enhanced raster below this value is ink. */
export const INK_BELOW=140;
/** Remove dark connected components of at most `maxArea` pixels (isolated speckle). */
export function removeSpecks({width:w,height:h,gray}:Gray,maxArea=9,darkBelow=INK_BELOW):Gray{
  const out=new Uint8ClampedArray(gray),seen=new Uint8Array(w*h),stack:number[]=[];
  for(let i=0;i<w*h;i++){
    if(seen[i]||gray[i]>=darkBelow)continue;
    const comp:number[]=[];stack.push(i);seen[i]=1;
    while(stack.length){
      const p=stack.pop()!;comp.push(p);
      if(comp.length>maxArea)break;
      const x=p%w,y=(p-x)/w;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const nx=x+dx,ny=y+dy;
        if(nx<0||ny<0||nx>=w||ny>=h)continue;
        const q=ny*w+nx;
        if(!seen[q]&&gray[q]<darkBelow){seen[q]=1;stack.push(q);}
      }
    }
    if(comp.length>maxArea){stack.length=0;continue;}
    for(const p of comp)out[p]=255;
  }
  return {width:w,height:h,gray:out};
}
