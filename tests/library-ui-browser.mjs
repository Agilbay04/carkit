import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(process.env.CV_PLAYWRIGHT||process.env.HOME+'/works/Mattermost-Agent/package.json');
const {chromium}=require('playwright');
const base=process.env.CV_BASE||'http://127.0.0.1:4293';
const browser=await chromium.launch();
try{
 for(const [width,colorScheme] of [[390,'dark'],[1440,'light']]){
  const context=await browser.newContext({viewport:{width,height:900},colorScheme});
  const p=await context.newPage();await p.goto(base+'/#/cv');await p.locator('.document-library').waitFor();
  await p.evaluate(async()=>{
   const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('castud');request.onsuccess=()=>resolve(request.result);request.onerror=reject;});
   await new Promise((resolve,reject)=>{const t=db.transaction(['cvs','letters','signatures'],'readwrite');t.oncomplete=resolve;t.onerror=reject;
    const canvas=document.createElement('canvas');canvas.width=42;canvas.height=24;canvas.getContext('2d').fillText('QA',2,15);const image=canvas.toDataURL();
    for(let i=1;i<=12;i++){
     const updatedAt=i,id=crypto.randomUUID();t.objectStore('cvs').add({id,title:`CV QA ${i}`,updatedAt,profile:{fullName:'',email:'',phone:'',location:'',summary:''},experiences:[],educations:[],skills:[]});
     t.objectStore('letters').add({id:crypto.randomUUID(),title:`Surat QA ${i}`,fields:{kind:'cover',fullName:'',language:'id'},createdAt:i,updatedAt});
     t.objectStore('signatures').add({id:crypto.randomUUID(),name:`Sign QA ${i}`,image,width:42,height:24,createdAt:i,updatedAt});
    }
   });db.close();
  });
  await p.reload();
  for(const [route,kind] of [['cv','cv'],['surat','letter'],['sign','signature']]){
   await p.goto(base+'/#/'+route);const list=p.locator(`.document-library[data-kind=${kind}]`),rows=list.locator('li');await rows.first().waitFor();
   assert.equal(await rows.count(),kind==='signature'?5:10);
   if(kind!=='signature'){
    const row=rows.first(),check=row.getByRole('checkbox');assert.equal((await check.boundingBox()).width,16);
    await check.check();assert.equal(await row.getAttribute('data-selected'),'true');
    const deletePath=await row.locator('.document-delete path').getAttribute('d');assert.match(deletePath,/M4 6h16/);
    await list.getByRole('button',{name:'Berikutnya'}).click();assert.equal(await rows.count(),2);assert.equal(await list.locator('li[data-selected=true]').count(),0);
    await rows.first().getByRole('checkbox').check();await list.getByRole('button',{name:'Hapus terpilih (2)'}).click();await p.getByRole('dialog',{name:'Konfirmasi hapus'}).getByRole('button',{name:'Ya, hapus'}).click();
    await list.getByText('1–10 dari 10',{exact:true}).waitFor();
    await rows.first().locator('.document-delete').click();await p.getByRole('dialog',{name:'Konfirmasi hapus'}).getByRole('button',{name:'Ya, hapus'}).click();await list.getByText('1–9 dari 9',{exact:true}).waitFor();
   }else{
    assert.equal(await list.getByRole('checkbox').count(),0);assert.equal(await list.getByRole('combobox').count(),0);await list.getByRole('button',{name:'Berikutnya'}).click();assert.equal(await rows.count(),5);
    const [meta,actions]=await Promise.all([rows.first().locator('.signature-row-meta').boundingBox(),rows.first().locator('.signature-actions').boundingBox()]);assert.ok(Math.abs((actions.y+actions.height/2)-(meta.y+meta.height/2))<1);
    const preview=rows.first().getByRole('button',{name:/Lihat pratinjau/});await preview.click();await p.locator('dialog .signature-enlarged').waitFor();await p.keyboard.press('Escape');await p.locator('dialog .signature-enlarged').waitFor({state:'hidden'});
    const search=list.getByRole('searchbox');await search.fill('sIgN QA 12');assert.equal(await rows.count(),1);await rows.first().getByRole('button',{name:'Hapus',exact:true}).click();await p.keyboard.press('Escape');assert.equal(await rows.count(),1);await search.fill('none');await list.getByText('Tidak ada tanda tangan yang cocok.').waitFor();await search.fill('');assert.equal(await rows.count(),5);
    if(width>=1000){const boxes=await p.locator('.sign-layout>section').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));assert.ok(Math.abs(boxes[0]-boxes[1])<1);}
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
   if(process.env.CV_ARTIFACTS)await list.screenshot({path:`${process.env.CV_ARTIFACTS}/carkit-library-${kind}-${width}.png`});
  }
  await context.close();
 }
 console.log('PASS libraries: 10 per page, isolated row highlight, cross-page bulk, delete icon and signature layout at 390/1440px');
}finally{await browser.close();}