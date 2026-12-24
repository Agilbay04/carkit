export type Placement='left'|'center'|'right';
export function fittedSize(width:number,height:number,maxWidth:number,maxHeight:number){
 const scale=Math.min(maxWidth/width,maxHeight/height,1);
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
export function signaturePlacement(pageWidth:number,pageHeight:number,imageWidth:number,imageHeight:number,requestedWidth:number,position:Placement,margin:number,yOffset:number){
 const width=Math.min(Math.max(24,requestedWidth),pageWidth-margin*2),height=width*imageHeight/imageWidth;
 const x=position==='left'?margin:position==='right'?pageWidth-margin-width:(pageWidth-width)/2;
 const y=Math.min(pageHeight-margin-height,Math.max(margin,yOffset));
 return {x,y,width,height};
}
export function inkBounds(data:Uint8ClampedArray,width:number,height:number,threshold=12){
 let minX=width,minY=height,maxX=-1,maxY=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;const alpha=data[i+3]!,r=data[i]!,g=data[i+1]!,b=data[i+2]!;const ink=alpha>threshold&&(r<245||g<245||b<245);if(ink){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}
 return maxX>=minX&&maxY>=minY?{x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1}:null;
}
