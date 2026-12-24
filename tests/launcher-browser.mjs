import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=process.env.CV_PLAYWRIGHT ? createRequire(process.env.CV_PLAYWRIGHT)('playwright') : await import('playwright');
const browser=await chromium.launch();
try {
 for (const width of [360,1440]) {
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.CV_BASE ?? 'http://127.0.0.1:4293/');
  await page.getByRole('heading',{name:'Beranda',exact:true}).waitFor();
  assert.equal(await page.locator('.wordmark strong').textContent(),'carkit');
  assert.equal(await page.locator('.wordmark small').textContent(),'Career Toolkit');
  assert.match(await page.title(),/carkit/);
  const launch=page.locator('.toolbar').getByRole('button',{name:'Cari alat',exact:true});
  await launch.click({timeout:2500});
  const dialog=page.getByRole('dialog',{name:'Cari alat',exact:true});
  const input=dialog.getByRole('searchbox'); assert.ok(await input.evaluate(el=>el===document.activeElement));
  await input.fill('xyzxyz'); await dialog.getByText('Tidak ada alat yang cocok.').waitFor();
  await page.keyboard.press('Escape'); await dialog.waitFor({state:'hidden'});
  assert.ok(await launch.evaluate(el=>el===document.activeElement));
  await page.keyboard.press('Control+k'); await dialog.waitFor();
  await input.fill('foto'); await page.keyboard.press('Enter');
  await page.waitForURL('**/#/photo');
  await page.getByRole('heading',{name:'Editor Foto',exact:true}).waitFor();
  await page.getByRole('link',{name:'carkit — Beranda',exact:true}).click();
  const setTheme = async label => {
    for (let i = 0; i < 3; i++) {
      const control = page.locator('.theme-control');
      if ((await control.getAttribute('aria-label'))?.startsWith(`Tema: ${label}.`)) break;
      await control.click();
    }
  };
  await setTheme('Gelap');
  await page.reload();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  await page.getByRole('heading',{name:'Beranda',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  if(process.env.CV_ARTIFACTS) await page.screenshot({path:`${process.env.CV_ARTIFACTS}/carkit-redesign-${width}-dark.png`});
  await setTheme('Terang');
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
  if(process.env.CV_ARTIFACTS) await page.screenshot({path:`${process.env.CV_ARTIFACTS}/carkit-redesign-${width}-light.png`});
  assert.deepEqual(errors,[]);
  await page.close();console.log(`PASS ${width}px: search, Escape focus, Ctrl+K, keyboard navigation, theme persistence, no overflow`);
 }
} finally {await browser.close();}
