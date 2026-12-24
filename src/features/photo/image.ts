export type Ratio = 'free'|'1:1'|'4:3'|'3:4'|'16:9'|'3:2'|'9:16'|'2:3'|'7:10';
export type CropRect = {x:number;y:number;width:number;height:number};
export const ratios:Record<Ratio,number|null> = {free:null,'1:1':1,'4:3':4/3,'3:4':3/4,'16:9':16/9,'3:2':3/2,'9:16':9/16,'2:3':2/3,'7:10':7/10};
export const printSizes = {'3×4':[354,472,'3:4'],'4×6':[472,709,'2:3'],'2×3':[236,354,'2:3'],'3R':[1051,1500,'7:10']} as const;
const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value));
export function centeredCrop(width:number,height:number,ratio:number|null):CropRect{
 if(!ratio)return {x:0,y:0,width,height};
 let cropWidth=width,cropHeight=width/ratio;
 if(cropHeight>height){cropHeight=height;cropWidth=height*ratio;}
 return {x:(width-cropWidth)/2,y:(height-cropHeight)/2,width:cropWidth,height:cropHeight};
}
export function constrainCrop(rect:CropRect,width:number,height:number,ratio:number|null,minSize=32):CropRect{
 let w=clamp(rect.width,Math.min(minSize,width),width),h=clamp(rect.height,Math.min(minSize,height),height);
 if(ratio){
  if(w/h>ratio)w=h*ratio;else h=w/ratio;
  w=Math.min(w,width);h=w/ratio;
  if(h>height){h=height;w=h*ratio;}
 }
 return {x:clamp(rect.x,0,width-w),y:clamp(rect.y,0,height-h),width:w,height:h};
}
export function moveCrop(rect:CropRect,dx:number,dy:number,width:number,height:number):CropRect{
 return {...rect,x:clamp(rect.x+dx,0,width-rect.width),y:clamp(rect.y+dy,0,height-rect.height)};
}
export function resizeCrop(rect:CropRect,dx:number,dy:number,width:number,height:number,ratio:number|null):CropRect{
 let w=rect.width+dx,h=rect.height+dy;
 if(ratio){if(Math.abs(dx)>Math.abs(dy))h=w/ratio;else w=h*ratio;}
 return constrainCrop({x:rect.x,y:rect.y,width:w,height:h},width,height,ratio);
}
export function fitWithin(width:number,height:number,maxDimension:number){
 const scale=Math.min(1,maxDimension/Math.max(width,height));
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export function sharpenPixels(data:Uint8ClampedArray,width:number,height:number,amount:number){
 const out=new Uint8ClampedArray(data);if(amount<=0||width<3||height<3)return out;
 const a=clamp(amount,0,2)*.32,center=1+8*a;
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const i=(y*width+x)*4;
  for(let c=0;c<3;c++){
   const value=data[i+c]*center-a*(data[i-4+c]+data[i+4+c]+data[i-width*4+c]+data[i+width*4+c]+data[i-width*4-4+c]+data[i-width*4+4+c]+data[i+width*4-4+c]+data[i+width*4+4+c]);
   out[i+c]=clamp(value,0,255);
  }
 }
 return out;
}
export function cropOutputSize(rect:CropRect,maxDimension:number){return fitWithin(rect.width,rect.height,maxDimension);}
