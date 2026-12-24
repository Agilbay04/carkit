import { PDFDocument, degrees } from 'pdf-lib';
import { signaturePlacement, type Placement } from './signature.ts';

function pngBytes(data:string){const base=data.slice(data.indexOf(',')+1);return Uint8Array.from(atob(base),c=>c.charCodeAt(0));}
export type VisualPlacement={x:number;y:number;width:number;height:number;angle:number};
export type PagePlacement={page:number;position:VisualPlacement;image:string};
export async function applySignatureToPages(file:File,placements:PagePlacement[]){
 const doc=await PDFDocument.load(await file.arrayBuffer());
 if(!placements.length||placements.some(({page})=>!Number.isInteger(page)||page<1||page>doc.getPageCount()))throw new Error('page');
 const images=new Map<string,Awaited<ReturnType<typeof doc.embedPng>>>();
 for(const {page,position:{angle,...rect},image} of placements){
  let embedded=images.get(image);
  if(!embedded){embedded=await doc.embedPng(pngBytes(image));images.set(image,embedded);}
  doc.getPage(page-1).drawImage(embedded,{...rect,rotate:degrees(angle)});
 }
 doc.setModificationDate(new Date());
 return new Blob([new Uint8Array(await doc.save()).buffer],{type:'application/pdf'});
}
export async function applySignatureToPdf(file:File,signatureImage:string,pageNumber:number,position:Placement|VisualPlacement,widthPoints=120,yOffset=48){
 const bytes=await file.arrayBuffer();const doc=await PDFDocument.load(bytes);
 const pages=doc.getPageCount();
 if(!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>pages)throw new Error('page');
 const image=await doc.embedPng(pngBytes(signatureImage));const page=doc.getPage(pageNumber-1);const {width,height}=page.getSize();

 if(typeof position==='string')page.drawImage(image,signaturePlacement(width,height,image.width,image.height,widthPoints,position,48,yOffset));
 else {const {angle,...rect}=position;page.drawImage(image,{...rect,rotate:degrees(angle)});}
 doc.setModificationDate(new Date());
 return new Blob([new Uint8Array(await doc.save()).buffer],{type:'application/pdf'});
}
