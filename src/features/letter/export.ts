import { AlignmentType, Document, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { LetterFields } from '../../db';
import { closing, displayLetterDate, contactLine, greeting, letterDetails, letterParagraphs, letterTitle, recipientLines, safeFilename } from './letter';

function signatureBytes(data:string){const base=data.slice(data.indexOf(',')+1);return Uint8Array.from(atob(base),c=>c.charCodeAt(0));}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function exportLetterWord(fields:LetterFields,title:string){
 const children:Paragraph[]=[];
 const alignment=fields.style?.theme==='modern'?AlignmentType.CENTER:AlignmentType.LEFT;
 const space=fields.style?.theme==='compact'?120:200;
 const fontName=fields.style?.font==='sans'?'Arial':fields.style?.font==='mono'?'Courier New':'Times New Roman';
 if(fields.fullName)children.push(new Paragraph({alignment,children:[new TextRun({text:fields.fullName,bold:true,size:30})]}));
 const contact=contactLine(fields);if(contact)children.push(new Paragraph({text:contact,alignment}));
 if(fields.city||fields.date)children.push(new Paragraph({text:[fields.city,displayLetterDate(fields.date,fields.language)].filter(Boolean).join(', '),alignment:AlignmentType.RIGHT,spacing:{after:space}}));
 for(const line of recipientLines(fields))children.push(new Paragraph(line));
 for(const detail of letterDetails(fields))children.push(new Paragraph({children:[new TextRun(detail)]}));
 children.push(new Paragraph({text:greeting(fields),spacing:{before:space,after:space}}));
 for(const text of letterParagraphs(fields))children.push(new Paragraph({children:text.split('\n').map((line,i)=>new TextRun({text:line,break:i?1:0})),spacing:{after:space}}));
 children.push(new Paragraph({text:'',spacing:{before:220}}),new Paragraph(closing(fields)));
 if(fields.signatureImage){const bytes=signatureBytes(fields.signatureImage);const png=await createImageBitmap(new Blob([bytes],{type:'image/png'}));const scale=Math.min(160/png.width,64/png.height);const transformation={width:png.width*scale,height:png.height*scale};png.close();children.push(new Paragraph({children:[new ImageRun({type:'png',data:bytes,transformation})]}));}
 children.push(new Paragraph({text:fields.fullName,spacing:{before:100}}));
 const doc=new Document({creator:'carkit',title,styles:{default:{document:{run:{font:fontName,size:22}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,right:1134,bottom:1134,left:1134}}},children}]});
 download(await Packer.toBlob(doc),`${safeFilename(title)}.docx`);
}
export async function exportLetterPdf(fields:LetterFields,title:string){
 const doc=await PDFDocument.create();doc.setTitle(title);doc.setCreator('carkit');
 const family=fields.style?.font==='sans'?[StandardFonts.Helvetica,StandardFonts.HelveticaBold]:fields.style?.font==='mono'?[StandardFonts.Courier,StandardFonts.CourierBold]:[StandardFonts.TimesRoman,StandardFonts.TimesRomanBold];
 const font=await doc.embedFont(family[0]),bold=await doc.embedFont(family[1]);
 let page=doc.addPage([595.28,841.89]),y=782;
 const left=64,right=64,max=595.28-left-right;
 const ensure=(space:number)=>{if(y-space<60){page=doc.addPage([595.28,841.89]);y=782;}};
 const leading=fields.style?.theme==='compact'?4:7;
 function line(text:string,size=11,isBold=false,align:'left'|'center'|'right'='left'){ensure(size+leading);const face=isBold?bold:font;const width=face.widthOfTextAtSize(text,size);page.drawText(text,{x:align==='center'?Math.max(left,(595.28-width)/2):align==='right'?Math.max(left,595.28-right-width):left,y,size,font:face,color:rgb(.12,.16,.13)});y-=size+leading;}
 function paragraph(text:string){for(const block of text.split('\n')){if(!block.trim()){y-=8;continue;}const words=block.split(/\s+/);let current='';for(const word of words){const next=current?`${current} ${word}`:word;if(font.widthOfTextAtSize(next,11)>max&&current){line(current);current=word;}else current=next;}if(current)line(current);y-=5;}}
 const align=fields.style?.theme==='modern'?'center':'left';if(fields.fullName)line(fields.fullName,17,true,align);const contact=contactLine(fields);if(contact)line(contact,10,false,align);y-=12;
 if(fields.city||fields.date)line([fields.city,displayLetterDate(fields.date,fields.language)].filter(Boolean).join(', '),10,false,'right');
 y-=8;for(const value of recipientLines(fields))line(value);for(const detail of letterDetails(fields))line(detail.text,11,detail.bold);y-=10;line(greeting(fields));y-=3;
 for(const value of letterParagraphs(fields))paragraph(value);
 y-=18;line(closing(fields));
 if(fields.signatureImage){ensure(70);const image=await doc.embedPng(signatureBytes(fields.signatureImage));const scale=Math.min(160/image.width,58/image.height);page.drawImage(image,{x:left,y:y-58,width:image.width*scale,height:image.height*scale});y-=66;}
 line(fields.fullName,11,true);
 const bytes=await doc.save();download(new Blob([new Uint8Array(bytes).buffer],{type:'application/pdf'}),`${safeFilename(title)}.pdf`);
}
export function defaultLetterTitle(fields:LetterFields){return letterTitle(fields);}
