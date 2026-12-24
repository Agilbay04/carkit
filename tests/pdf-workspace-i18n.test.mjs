import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './pdf-hooks.mjs';
const {pdfDictionary,createPdfT}=await import('../src/features/pdf/pdfText.ts');

test('the rebuilt PDF workspace uses the shared language preference for both ID and EN',async()=>{
 const page=await readFile(new URL('../src/features/pdf/PdfPage.tsx',import.meta.url),'utf8');
 assert.match(page,/useLanguage\(\)/);
 assert.doesNotMatch(page,/setLang\(|localStorage|sessionStorage|language-switch/);
 assert.match(page,/en=lang==='en'/);
 assert.match(page,/<select[^\n]+value=\{mode\}/);
 assert.match(page,/<select[^\n]+value=\{preset\}/);
 assert.match(page,/onDragEnd=/);
 assert.equal([...page.matchAll(/<FileDrop\b/g)].length,1);
 assert.match(page,/onFiles=\{mode==='merge'/);
 assert.match(page,/groups/);
 assert.match(page,/chosenPages/);
 assert.match(page,/sourcePreview/);
 assert.match(page,/resultPreview/);
});

test('PDF dictionaries retain all operation labels in both languages',()=>{
 for(const lang of ['id','en']){
  const t=createPdfT(lang);
  for(const key of ['mode.merge','mode.extract','mode.split','mode.compress'])assert.ok(t(key));
  assert.ok(pdfDictionary[lang]['page.private']);
 }
});