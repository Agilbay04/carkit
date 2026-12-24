import test from 'node:test';
import assert from 'node:assert/strict';
import { blankLetter, generateBody, letterParagraphs, recipientLines, safeFilename } from '../src/features/letter/letter.ts';
const base=()=>({...blankLetter('cover','id'),fullName:'Ayu',company:'Contoh',position:'Analis',source:'Portal'});
test('cover letter body includes applicant, position, company and source',()=>{
 const body=generateBody(base());assert.match(body,/Ayu/);assert.match(body,/Analis/);assert.match(body,/Contoh/);assert.match(body,/Portal/);
});
test('offer acceptance does not invent missing terms',()=>{
 const fields={...blankLetter('offer','en'),fullName:'Ayu',company:'Contoh',position:'Analyst'};
 const body=generateBody(fields);assert.match(body,/accept the offer/);assert.doesNotMatch(body,/compensation|start work on/);
});
test('letter paragraphs retain user wording and remove only blank separators',()=>{
 const fields={...base(),body:'Paragraf satu.\n\n\nParagraf dua.\nBaris kedua.'};
 assert.deepEqual(letterParagraphs(fields),['Paragraf satu.','Paragraf dua.\nBaris kedua.']);
 assert.deepEqual(recipientLines({...base(),recipient:'HRD',address:'Jl. Contoh'}),['HRD','Contoh','Jl. Contoh']);
 assert.deepEqual(recipientLines({...blankLetter('offer','en'),recipient:'HR',company:'Contoh',offerDate:'1 Dec 2026',reference:'OF-12'}),['HR','Contoh','Offer date: 1 Dec 2026','Reference: OF-12']);
});
test('export filename cannot introduce directories',()=>{
 assert.equal(safeFilename('../Surat Lamaran / Ayu'),'surat-lamaran-ayu');
});
