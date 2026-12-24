import test from 'node:test';
import assert from 'node:assert/strict';
import { inkBounds, signaturePlacement } from '../src/features/sign/signature.ts';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { applySignatureToPdf } from '../src/features/sign/pdf.ts';

test('PDF signature placement remains within the page and keeps aspect ratio',()=>{
 const left=signaturePlacement(600,800,400,100,180,'left',40,60);
 assert.deepEqual(left,{x:40,y:60,width:180,height:45});
 const right=signaturePlacement(600,800,400,100,180,'right',40,60);
 assert.equal(right.x,380);
 const center=signaturePlacement(600,800,400,100,180,'center',40,60);
 assert.equal(center.x,210);
});
test('blank canvas has no signature bounds and ink is detected with padding later',()=>{
 const blank=new Uint8ClampedArray(4*4*4);assert.equal(inkBounds(blank,4,4),null);
 blank[(1*4+1)*4+3]=255;blank[(1*4+1)*4]=20;
 assert.deepEqual(inkBounds(blank,4,4),{x:1,y:1,width:1,height:1});
});
test('a visual signature can be placed on an actual PDF page',async()=>{
 const doc=await PDFDocument.create();doc.addPage([500,700]);
 const input=new File([new Uint8Array(await doc.save()).buffer],'offering.pdf',{type:'application/pdf'});
 const png=await readFile(new URL('../public/icon-192.png',import.meta.url));
 const signatureImage=`data:image/png;base64,${png.toString('base64')}`;
 const blob=await applySignatureToPdf(input,signatureImage,1,'right',120,60);
 const reopened=await PDFDocument.load(await blob.arrayBuffer());
 assert.equal(reopened.getPageCount(),1);assert.equal(reopened.getPage(0).node.Resources().toString().includes('XObject'),true);
 await assert.rejects(applySignatureToPdf(input,signatureImage,2,'right',120,60),/page/);
});
