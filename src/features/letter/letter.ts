import { moneyText } from '../../financial-format.ts';
import type { LetterFields } from '../../db';
import { validDate } from '../../input-validation.ts';
export function displayLetterDate(value:string,language:LetterLanguage){
 return validDate(value)?new Intl.DateTimeFormat(language==='id'?'id-ID':'en-US',{dateStyle:'long',timeZone:'UTC'}).format(new Date(`${value}T00:00:00Z`)):value;
}
export type LetterLanguage='id'|'en';
export function blankLetter(kind:LetterFields['kind'],language:LetterLanguage):LetterFields{
 return {kind,language,fullName:'',email:'',phone:'',city:'',date:'',recipient:'',company:'',position:'',address:'',source:'',offerDate:'',startDate:'',salary:'',reference:'',body:'',closing:'',signatureId:undefined,signatureImage:undefined,signatureName:undefined};
}
export function generateBody(fields:LetterFields):string{
 const id=fields.language==='id';
 const company=fields.company||(id?'[nama perusahaan]':'[company name]');
 const position=fields.position||(id?'[posisi]':'[position]');
 if(fields.kind==='offer'){
  return id
   ?`Saya ${fields.fullName||'[nama lengkap]'} menyatakan menerima tawaran untuk posisi ${position} di ${company}. Saya telah membaca dan menyetujui ketentuan yang disampaikan dalam surat penawaran.${fields.startDate?` Saya dapat mulai bekerja pada ${displayLetterDate(fields.startDate,fields.language)}.`:''}${fields.salary?` Saya memahami bahwa kompensasi yang disepakati adalah ${moneyText(fields.salary,fields.salaryCurrency,fields.language)}.`:''}`
   :`I, ${fields.fullName||'[full name]'}, accept the offer for the position of ${position} at ${company}. I have read and agree to the terms set out in the offer letter.${fields.startDate?` I can start work on ${displayLetterDate(fields.startDate,fields.language)}.`:''}${fields.salary?` I understand that the agreed compensation is ${moneyText(fields.salary,fields.salaryCurrency,fields.language)}.`:''}`;
 }
 return id
  ?`Saya ${fields.fullName||'[nama lengkap]'} bermaksud melamar posisi ${position} di ${company}.${fields.source?` Informasi lowongan tersebut saya peroleh dari ${fields.source}.`:''}\n\nSaya tertarik dengan kesempatan ini dan ingin berdiskusi lebih lanjut mengenai bagaimana pengalaman serta kemampuan saya dapat memberikan kontribusi bagi tim Anda.`
  :`I, ${fields.fullName||'[full name]'}, am writing to apply for the position of ${position} at ${company}.${fields.source?` I learned about this vacancy through ${fields.source}.`:''}\n\nI am interested in this opportunity and would welcome the chance to discuss how my experience and skills could contribute to your team.`;
}
export function greeting(fields:LetterFields){return fields.language==='id'?'Dengan hormat,':'Dear Hiring Manager,';}
export function closing(fields:LetterFields){return fields.closing||(fields.language==='id'?'Hormat saya,':'Sincerely,');}
export function letterParagraphs(fields:LetterFields):string[]{
 return fields.body.split(/\n\s*\n/g).map(x=>x.trim()).filter(Boolean);
}
export function letterTitle(fields:LetterFields){
 const id=fields.language==='id';
 return fields.kind==='offer'?(id?'Surat Penerimaan Tawaran':'Offer Acceptance Letter'):(id?'Surat Lamaran':'Cover Letter');
}
export function recipientLines(fields:LetterFields):string[]{
 const reference=fields.reference?`${fields.language==='id'?'Nomor referensi: ':'Reference: '}${fields.reference}`:'';
 const offerDate=fields.offerDate?`${fields.language==='id'?'Tanggal penawaran: ':'Offer date: '}${displayLetterDate(fields.offerDate,fields.language)}`:'';
 return [fields.recipient,fields.company,fields.address,offerDate,reference].map(x=>x.trim()).filter(Boolean);
}
export function contactLine(fields:LetterFields):string{return [fields.email,fields.phone].map(x=>x.trim()).filter(Boolean).join(' · ');}
export function letterDetails(fields:LetterFields){
 const id=fields.language==='id';
 return [
  ...(fields.subject?.trim()?[{text:`${id?'Perihal':'Subject'}: ${fields.subject.trim()}`,bold:true}]:[]),
  ...(fields.attachments?.trim()?[{text:`${id?'Lampiran':'Attachments'}: ${fields.attachments.trim()}`,bold:false}]:[]),
 ];
}
export function safeFilename(value:string){return value.trim().replace(/[^a-zA-Z0-9\u00C0-\u024F]+/g,'-').replace(/^-|-$/g,'').toLowerCase()||'surat';}