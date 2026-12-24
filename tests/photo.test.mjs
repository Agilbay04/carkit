import test from 'node:test';
import assert from 'node:assert/strict';
import { centeredCrop, constrainCrop, fitWithin, moveCrop, ratios, resizeCrop, sharpenPixels } from '../src/features/photo/image.ts';

test('centered crop respects portrait, square and wide ratios',()=>{
 assert.deepEqual(centeredCrop(1000,800,1),{x:100,y:0,width:800,height:800});
 assert.deepEqual(centeredCrop(800,1000,4/3),{x:0,y:200,width:800,height:600});
 assert.deepEqual(centeredCrop(1000,500,16/9),{x:55.5555555555556,y:0,width:888.8888888888888,height:500});
 assert.deepEqual(centeredCrop(100,80,null),{x:0,y:0,width:100,height:80});
});
test('crop movement and resizing stay inside the image',()=>{
 const moved=moveCrop({x:10,y:20,width:100,height:80},-100,500,400,300);
 assert.deepEqual(moved,{x:0,y:220,width:100,height:80});
 const resized=resizeCrop({x:20,y:30,width:100,height:100},1000,1000,400,300,1);
 assert.deepEqual(resized,{x:20,y:0,width:300,height:300});
 assert.ok(Math.abs(constrainCrop({x:-50,y:-50,width:9999,height:9999},300,200,ratios['3:2']).width-300)<.001);
});
test('output fits the longest side without enlarging small images',()=>{
 assert.deepEqual(fitWithin(4000,3000,1600),{width:1600,height:1200});
 assert.deepEqual(fitWithin(500,300,1600),{width:500,height:300});
 assert.deepEqual(fitWithin(300,600,200),{width:100,height:200});
});
test('sharpening increases local contrast while retaining alpha',()=>{
 const width=5,height=5,data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;data[i]=data[i+1]=data[i+2]=x<2?0:255;data[i+3]=180;}
 const out=sharpenPixels(data,width,height,1);
 assert.ok(out[(2*width+1)*4]<10);
 assert.ok(out[(2*width+2)*4]>245);
 assert.equal(out[(2*width+2)*4+3],180);
 assert.deepEqual(sharpenPixels(data,width,height,0),data);
});
