import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const {chromium}=createRequire(process.env.HOME+'/works/Mattermost-Agent/package.json')('playwright');
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const base=process.env.CV_BASE??'http://127.0.0.1:4293';
 await p.goto(base);await p.getByRole('heading',{name:'Beranda',exact:true}).waitFor();
 await p.evaluate(()=>{localStorage.clear();localStorage.setItem('castud:bahasa','en');localStorage.setItem('castud:tema','Gelap');});
 await p.reload();await p.getByRole('heading',{name:'Home',exact:true}).waitFor();
 assert.equal(await p.locator('.wordmark strong').textContent(),'carkit');assert.equal(await p.locator('.footer-copy strong').textContent(),'carkit');
 assert.equal(await p.locator('.wordmark small').textContent(),'Career Toolkit');
 assert.equal(await p.evaluate(()=>document.documentElement.lang),'en');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
 assert.equal(await p.evaluate(()=>/castud|carstud|study/i.test(document.body.innerText)),false);
 const manifest=await p.evaluate(async()=>{const link=document.querySelector('link[rel=manifest]');return link?await (await fetch(link.href)).json():null;});
 assert.equal(manifest.name,'carkit — Career Toolkit');assert.equal(manifest.short_name,'carkit');
 await p.getByRole('button',{name:'Bahasa Indonesia',exact:true}).click();
 assert.equal(await p.evaluate(()=>localStorage.getItem('carkit:bahasa')),'id');
 for(let i=0;i<3;i++){const label=await p.locator('.theme-control').getAttribute('aria-label');if(label?.startsWith('Tema: Terang.'))break;await p.locator('.theme-control').click();}
 assert.equal(await p.evaluate(()=>localStorage.getItem('carkit:tema')),'Terang');
 const menu=p.getByRole('button',{name:'Buka menu',exact:true});if(await menu.isVisible())await menu.click();
 await p.getByRole('navigation',{name:'Navigasi utama'}).getByRole('link',{name:'Pengaturan Data',exact:true}).click();
 const event=p.waitForEvent('download');await p.getByRole('button',{name:'Unduh JSON',exact:true}).click();const file=await event;
 assert.match(file.suggestedFilename(),/^carkit-\d{4}-\d{2}-\d{2}\.json$/);
 const data=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(data.app,'carkit');
 console.log('PASS: carkit visible brand, PWA manifest, legacy language/theme migration and carkit backup');
}finally{await browser.close();}
