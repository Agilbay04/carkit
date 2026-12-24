// Run against a local carkit server: CV_BASE=http://127.0.0.1:4298 CV_PLAYWRIGHT=/path/to/package.json node tests/cv-browser.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = process.env.CV_PLAYWRIGHT
  ? createRequire(process.env.CV_PLAYWRIGHT)('playwright') : await import('playwright');
const base = new URL(process.env.CV_BASE ?? 'http://127.0.0.1:4298');
const browser = await chromium.launch();
const scratch = await mkdtemp(join(tmpdir(), 'carkit-cv-'));
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
const external = [];
const failedRequests = [];
page.on('pageerror', error => errors.push(error.message));
page.on('requestfailed', request => failedRequests.push([request.url(), request.failure()?.errorText]));
page.on('response', response => { if (response.status() >= 400) failedRequests.push([response.url(), response.status()]); });
page.on('request', request => { if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== base.origin) external.push(request.url()); });
const btn = (name) => page.getByRole('button', { name, exact: true });
const fill = (name, value) => page.getByLabel(name, { exact: true }).fill(value);
const stored = () => page.getByText('Tersimpan', { exact: true }).waitFor();
const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));

try {
  const start = new URL(base);
  start.hash = '/cv';
  await page.goto(start.href);
  await page.getByRole('heading', { name: 'Pembuat CV', exact: true }).waitFor({ timeout: 5000 });
  await btn('Buat CV').click();
  await fill('Judul CV', 'CV Contoh');
  await fill('Nama lengkap', 'Raka Contoh');
  await fill('Ringkasan', 'RINGKASAN-AWAL');
  assert.deepEqual(await page.locator('.carkit-cv-paper .cv-justify').first().evaluate(el=>{const style=getComputedStyle(el);return [style.textAlign,style.textAlignLast];}),['justify','start']);
  await btn('Tambah pengalaman').click();
  await fill('Jabatan', 'Peran uji');
  await fill('Perusahaan', 'Perusahaan contoh');
  await fill('Bulan mulai', '2020-07');
  await page.getByLabel('Masih bekerja di sini').check();
  await fill('Pencapaian (satu per baris)', Array.from({ length: 42 }, (_, i) => `Butir pengalaman nomor ${i + 1}. Contoh kalimat untuk menguji hasil cetak.`).join('\n'));
  await btn('Tambah pendidikan').click();
  await fill('Institusi', 'Institusi contoh');
  await btn('Tambah keahlian').click();
  await fill('Keahlian 1', 'Keahlian contoh');
  await btn('Tambah proyek').click();
  await fill('Nama proyek', 'Proyek contoh');
  await fill('Tautan proyek', 'https://example.com/portfolio');
  await btn('Tambah sertifikasi').click();
  await fill('Nama sertifikasi', 'Sertifikat contoh');
  for (const theme of ['modern','compact','classic']) {
    await page.getByLabel('Tata letak dokumen').selectOption(theme);
    assert.equal(await page.locator('.carkit-cv-paper').getAttribute('data-document-theme'), theme);
  }
  await page.getByLabel('Font dokumen').selectOption('georgia');
  assert.match(await page.locator('.carkit-cv-paper').evaluate(el=>getComputedStyle(el).fontFamily), /Georgia/);
  await stored();
  const original = page.url();
  await noOverflow();
  assert.equal(await page.locator('.carkit-cv-editor').isVisible(), true);
  assert.equal(await page.locator('.carkit-cv-paper').isVisible(), true);
  if (process.env.CV_ARTIFACTS) await page.screenshot({ path: join(process.env.CV_ARTIFACTS, 'carkit-cv-1440.png') });

  await page.evaluate(() => { window.print = () => { document.body.dataset.didPrint = 'yes'; }; });
  await fill('Ringkasan', 'RINGKASAN-CETAK');
  await btn('Cetak / Simpan PDF').click();
  await page.waitForFunction(() => document.body.dataset.didPrint === 'yes');
  await stored();
  const file = join(scratch, 'cv.pdf');
  await writeFile(file, await page.pdf({ preferCSSPageSize: true }));
  const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' });
  assert.match(info, /Pages:\s+2\b/);
  assert.match(info, /Page size:.*A4/);
  const text = execFileSync('pdftotext', [file, '-'], { encoding: 'utf8' });
  let previous = -1;
  for (const item of ['Raka Contoh', 'RINGKASAN-CETAK', 'Peran uji', 'nomor 42', 'Institusi contoh', 'Keahlian contoh', 'Proyek contoh', 'Sertifikat contoh']) {
    const at = text.indexOf(item);
    assert.ok(at > previous, `missing/out-of-order PDF text: ${item}\n${text}`);
    previous = at;
  }
  assert.doesNotMatch(text, /Cetak \/ Simpan PDF|Pembuat CV|Workspace|Nama lengkap/);

  await page.setViewportSize({ width: 360, height: 800 });
  for (let i = 0; i < 3 && await page.locator('html').getAttribute('data-theme') !== 'dark'; i++) {
    await page.locator('.theme-control').click();
  }
  assert.equal(await page.locator('.carkit-cv-paper').isVisible(), false);
  await btn('Pratinjau').press('Enter');
  await noOverflow();
  assert.equal(await page.locator('.carkit-cv-paper').isVisible(), true);
  assert.equal(await page.locator('.carkit-cv-editor').isVisible(), false);
  assert.equal(await page.locator('.carkit-cv-paper').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
  if (process.env.CV_ARTIFACTS) await page.screenshot({ path: join(process.env.CV_ARTIFACTS, 'carkit-cv-360.png') });
  await btn('Edit').click();
  await noOverflow();

  const home = page.getByRole('link', { name: 'carkit — Beranda', exact: true });
  await fill('Nama lengkap', 'Raka Tersimpan');
  await home.click();
  await page.getByRole('heading', { name: 'Beranda', exact: true }).waitFor();
  const openMenu = page.getByRole('button', { name: 'Buka menu', exact: true });
  if (await openMenu.isVisible()) await openMenu.click();
  await page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: 'Pembuat CV' }).click();
  await page.getByRole('link', { name: 'CV Contoh', exact: false }).click();
  await page.waitForURL(original);
  await page.reload();
  assert.equal(await page.getByLabel('Nama lengkap').inputValue(), 'Raka Tersimpan');
  await fill('Portofolio', 'javascript:alert(0)');
  await home.click();
  await page.getByText('Gagal menyimpan', { exact: true }).waitFor();
  assert.equal(page.url(), original);
  await btn('Tetap di editor').click();
  await fill('Portofolio', 'https://example.com');
  await stored();
  await btn('Duplikat').click();
  await page.waitForURL(url => url.href !== original && url.hash.startsWith('#/cv?id='));
  await page.getByRole('heading', { name: 'CV Contoh (salinan)', exact: true }).waitFor();
  assert.match(await page.getByLabel('Judul CV').inputValue(), /salinan/);

  await fill('Nama lengkap', 'Raka Salinan');
  await page.evaluate(() => history.back());
  await page.waitForURL(original);
  await page.getByRole('heading', { name: 'CV Contoh', exact: true }).waitFor();
  assert.equal(await page.getByLabel('Nama lengkap').inputValue(), 'Raka Tersimpan');
  await page.evaluate(() => history.forward());
  await page.waitForURL(url => url.href !== original && url.hash.startsWith('#/cv?id='));
  await page.getByRole('heading', { name: 'CV Contoh (salinan)', exact: true }).waitFor();
  assert.equal(await page.getByLabel('Nama lengkap').inputValue(), 'Raka Salinan');

  const duplicateId = new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('id');
  const applicationId = await page.evaluate(async cvId => {
    const open = indexedDB.open('castud');
    const db = await new Promise((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    const id = crypto.randomUUID();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('applications', 'readwrite');
        transaction.objectStore('applications').add({ id, cvId, company: 'Contoh', position: 'Staf', status: 'wishlist', updatedAt: 1 });
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
      return id;
    } finally { db.close(); }
  }, duplicateId);
  await btn('Hapus CV').click();
  await page.getByText('1 lamaran tertaut', { exact: false }).waitFor();
  await btn('Hapus permanen').click();
  await page.waitForURL(url => url.hash === '#/cv');
  await page.getByRole('link', { name: 'CV Contoh', exact: false }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'CV Contoh (salinan)', exact: false }).count(), 0);
  const application = await page.evaluate(async id => {
    const open = indexedDB.open('castud');
    const db = await new Promise((resolve, reject) => { open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error); });
    try {
      const record = db.transaction('applications').objectStore('applications').get(id);
      return await new Promise((resolve, reject) => { record.onsuccess = () => resolve(record.result); record.onerror = () => reject(record.error); });
    } finally { db.close(); }
  }, applicationId);
  assert.equal(application.id, applicationId);
  assert.equal(application.cvId, undefined);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('PASS Chromium: 360/1440px, profile/all sections, live preview, 2-page A4 text/order, flush on print/navigation/Back, failure guard, duplicate/delete, no external requests');
} catch (error) {
  console.error(page.url(), errors, failedRequests, (await page.locator('body').innerText()).slice(0, 500));
  throw error;
} finally {
  await browser.close();
  await rm(scratch, { recursive: true, force: true });
}
