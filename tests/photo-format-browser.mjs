import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire(process.env.CV_PLAYWRIGHT||process.env.HOME+'/works/Mattermost-Agent/package.json');
const {chromium}=require('playwright');
const browser=await chromium.launch();
try{
 const context=await browser.newContext({viewport:{width:390,height:850},acceptDownloads:true,colorScheme:'dark'});
 const p=await context.newPage();await p.goto((process.env.CV_BASE||'http://127.0.0.1:4293')+'/#/photo');
 for(const [ext,mime,signature] of [['png','image/png',b=>b.readUInt16BE(0)===0x8950],['jpg','image/jpeg',b=>b.readUInt16BE(0)===0xffd8],['webp','image/webp',b=>b.toString('ascii',8,12)==='WEBP']]){
  const bytes=await p.evaluate(mime=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(0,0,32,64);const urn=c.toDataURL(mime);return Array.from(atob(urn.split(',')[1]),c=>c.charCodeAt(0));},mime);
  await p.locator('.photo-stage input[type=file]').setInputFiles({name:`photo.${ext}`,mimeType:'application/octet-stream',buffer:Buffer.from(bytes)});
  await p.getByAltText(`photo.${ext}`,{exact:true}).waitFor();assert.equal(await p.getByLabel('Format hasil').inputValue(),mime);
  await p.getByLabel('Format hasil').selectOption(mime==='image/jpeg'?'image/png':'image/jpeg');
  await p.getByRole('button',{name:'Atur ulang',exact:true}).click();assert.equal(await p.getByLabel('Format hasil').inputValue(),mime);
  await p.getByRole('button',{name:'Proses foto',exact:true}).click();const link=p.getByRole('link',{name:'Unduh foto',exact:true});await link.waitFor();
  const event=p.waitForEvent('download');await link.click();const dl=await event;assert.equal(dl.suggestedFilename(),`photo-carkit.${ext}`);assert.ok(signature(await readFile(await dl.path())));
 }
 console.log('PASS photo: PNG, JPEG and WebP source bytes determine defaults on upload/reset and actual export');
 await context.close();
}finally{await browser.close();}
