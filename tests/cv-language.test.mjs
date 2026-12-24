import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

async function playwrightChromium() {
  try {
    return process.env.CV_PLAYWRIGHT
      ? createRequire(process.env.CV_PLAYWRIGHT)('playwright').chromium
      : (await import('playwright')).chromium;
  } catch {
    return undefined;
  }
}
const chromium = await playwrightChromium();

test('CV Builder switches ID/EN in place without rewriting drafts or document content', {
  skip: !chromium && 'Set CV_PLAYWRIGHT to a Playwright package.json',
  timeout: 60_000,
}, async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const profile = await mkdtemp(join(tmpdir(), 'carkit-cv-language-'));
  const server = await createServer({ configFile: join(root, 'vite.config.ts'), root, cacheDir: join(profile, 'vite-cache'),
    optimizeDeps: { entries: ['tests/cv-language-harness.html'] }, server: { host: '127.0.0.1', port: 0 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ headless: true, executablePath: process.env.CARKIT_CHROMIUM ?? process.env.CASTUD_CHROMIUM });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const page = await context.newPage();
    const errors = [], external = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(origin).origin) external.push(request.url());
    });
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    const button = name => page.getByRole('button', { name, exact: true });
    const fill = (name, value) => page.getByLabel(name, { exact: true }).fill(value);
    const stored = () => page.getByText('Tersimpan', { exact: true }).waitFor();
    const selectLanguage = lang => page.getByRole('button', { name: lang === 'en' ? 'English' : 'Bahasa Indonesia', exact: true }).click();
    const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    const readCv = id => page.evaluate(async cvId => {
      const open = indexedDB.open('castud');
      const database = await new Promise((resolve, reject) => {
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        const request = database.transaction('cvs').objectStore('cvs').get(cvId);
        return await new Promise((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      } finally { database.close(); }
    }, id);

    await page.goto(`${origin}/tests/cv-language-harness.html#/cv`);
    await page.getByRole('heading', { name: 'Pembuat CV', exact: true }).waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'id');
    await page.getByText('Belum ada CV', { exact: true }).waitFor();
    await button('Buat CV').click();
    await page.getByRole('heading', { name: 'CV tanpa judul', exact: true }).waitFor();
    await fill('Judul CV', 'CV Bahasa Campuran');
    await fill('Nama lengkap', 'Ayu Prameswari');
    await fill('Email', 'ayu@example.com');
    await fill('Nomor telepon', '+62 812 3456 7890');
    await fill('Lokasi', 'Bandung, Indonesia');
    await fill('LinkedIn', 'https://www.linkedin.com/in/ayu-prameswari');
    await fill('Portofolio', 'https://example.com/ayu');
    await fill('Ringkasan', 'Saya suka bekerja dengan data — please keep this exactly.');
    await button('Tambah pengalaman').click();
    await fill('Jabatan', 'Analis Data / Data Analyst');
    await fill('Perusahaan', 'PT Nusantara Contoh');
    await fill('Lokasi kerja', 'Bandung / Remote');
    await fill('Bulan mulai', '2021-05');
    await page.getByLabel('Masih bekerja di sini').check();
    await fill('Pencapaian (satu per baris)', 'Membangun dasbor penjualan\nBuilt reporting dashboards');
    await button('Tambah pendidikan').click();
    await fill('Institusi', 'Universitas Contoh');
    await fill('Gelar atau jenjang', 'Sarjana Informatika / BSc');
    await fill('Bidang studi', 'Sistem Informasi');
    await fill('Tahun lulus', '2024');
    await fill('IPK (opsional)', '3,80');
    await button('Tambah keahlian').click();
    await fill('Keahlian 1', 'SQL dan analisis / SQL and analysis');
    await button('Tambah proyek').click();
    await fill('Nama proyek', 'Proyek internal / Internal project');
    await fill('Tautan proyek', 'https://example.com/project');
    await fill('Deskripsi proyek', 'Dibuat untuk tim sendiri — built in-house.');
    await button('Tambah sertifikasi').click();
    await fill('Nama sertifikasi', 'Sertifikat Analitik / Analytics Certificate');
    await fill('Penerbit', 'Lembaga Contoh');
    await fill('Tahun terbit', '2024');
    await stored();

    const originalUrl = page.url();
    const cvId = new URLSearchParams(new URL(originalUrl).hash.split('?')[1]).get('id');
    const original = await readCv(cvId);
    assert.ok(original && original.id === cvId);
    assert.equal(await page.getByLabel('Bulan mulai', { exact: true }).getAttribute('lang'), 'id-ID');
    await page.getByText('Pilih bulan dan tahun. Kosongkan bulan selesai jika kamu masih bekerja di sini.', { exact: true }).waitFor();
    const previewBefore = await page.locator('.carkit-cv-paper').innerText();

    await selectLanguage('en');
    await page.getByRole('heading', { name: 'CV Bahasa Campuran', exact: true }).waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.equal(await page.locator('.language-switch').count(), 1);
    assert.equal(await page.locator('.carkit-cv .language-switch').count(), 0, 'CV has no local language control');
    assert.equal(await page.getByLabel('CV title', { exact: true }).inputValue(), 'CV Bahasa Campuran');
    assert.equal(await page.getByLabel('Full name', { exact: true }).inputValue(), 'Ayu Prameswari');
    assert.equal(await page.getByLabel('Professional summary', { exact: true }).inputValue(), original.profile.summary);
    assert.equal(await page.getByLabel('Start month', { exact: true }).getAttribute('lang'), 'en-GB');
    await page.getByText('Choose a month and year. Leave the end month blank if you still work here.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Print / Save as PDF', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Remove work experience 1', exact: true }).waitFor();
    await page.getByText('Autosave is on', { exact: true }).waitFor();
    const previewAfter = await page.locator('.carkit-cv-paper').innerText();
    assert.notEqual(previewAfter, previewBefore, 'generated document labels and month abbreviations follow the global language');
    for (const text of ['Ayu Prameswari', 'Saya suka bekerja dengan data — please keep this exactly.', 'Analis Data / Data Analyst · PT Nusantara Contoh', 'Membangun dasbor penjualan', 'Built reporting dashboards', 'Universitas Contoh', 'SQL dan analisis / SQL and analysis', 'Proyek internal / Internal project', 'Dibuat untuk tim sendiri — built in-house.', 'Sertifikat Analitik / Analytics Certificate', 'Lembaga Contoh · 2024']) {
      assert.ok(previewAfter.includes(text), `entered CV content was changed or lost: ${text}`);
    }
    assert.match(previewAfter, /Professional summary/);
    assert.match(previewAfter, /May 2021 – Present/);
    assert.match(previewAfter, /GPA 3,80/);
    assert.deepEqual(await readCv(cvId), original, 'language switching does not write or rewrite the record');
    const heights = await page.locator('.carkit-cv-field :is(input,textarea)').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height));
    assert.ok(heights.length >= 15 && heights.every(height => height >= 44), `CV fields need 44px targets: ${heights.join(', ')}`);
    const contrast = await page.locator('.carkit-cv-field input').first().evaluate(input => {
      const luminance = color => {
        const values = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => value / 255)
          .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
        return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
      };
      const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const placeholder = luminance(getComputedStyle(input, '::placeholder').color);
      const background = luminance(getComputedStyle(input).backgroundColor);
      const border = luminance(getComputedStyle(input).borderColor);
      return { placeholder: ratio(placeholder, background), border: ratio(border, background) };
    });
    assert.ok(contrast.placeholder >= 4.5 && contrast.border >= 3, `input contrast is too low: ${JSON.stringify(contrast)}`);

    await page.evaluate(() => { window.print = () => { document.body.dataset.didPrint = 'yes'; }; });
    await button('Print / Save as PDF').click();
    await page.waitForFunction(() => document.body.dataset.didPrint === 'yes');
    const pdfText = execFileSync('pdftotext', ['-', '-'], { input: await page.pdf({ preferCSSPageSize: true }), encoding: 'utf8' });
    assert.match(pdfText, /Professional summary/);
    assert.match(pdfText, /May 2021 – Present/);
    assert.match(pdfText, /Saya suka bekerja dengan data — please keep this exactly\./);
    assert.doesNotMatch(pdfText, /Print \/ Save as PDF|CV title|Autosave is on/);
    assert.equal(await readCv(cvId).then(cv => cv.profile.summary), original.profile.summary);

    await page.setViewportSize({ width: 360, height: 800 });
    await noOverflow();
    await selectLanguage('id');
    await page.getByLabel('Nama lengkap', { exact: true }).waitFor();
    const previewIdAgain = await page.locator('.carkit-cv-paper').innerText();
    assert.match(previewIdAgain, /Ringkasan/);
    assert.match(previewIdAgain, /Mei 2021 – Saat ini/);
    assert.ok(previewIdAgain.includes('Saya suka bekerja dengan data — please keep this exactly.'));
    await noOverflow();
    await page.setViewportSize({ width: 1440, height: 900 });

    const pendingSummary = 'DRAF BAHASA — tetap persis, including English.';
    await fill('Ringkasan', pendingSummary);
    await selectLanguage('en');
    await page.getByLabel('Professional summary', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('Professional summary', { exact: true }).inputValue(), pendingSummary);
    await page.getByText('Saved', { exact: true }).waitFor();
    assert.equal((await readCv(cvId)).profile.summary, pendingSummary);

    await fill('Portfolio', 'javascript:alert(0)');
    await page.getByText('Could not save', { exact: true }).waitFor();
    await page.getByRole('alert').filter({ hasText: 'Enter a full HTTP or HTTPS address for each link.' }).waitFor();
    await button('Try saving again').waitFor();
    const stillStored = await readCv(cvId);
    assert.equal(stillStored.profile.portfolio, original.profile.portfolio, 'invalid draft cannot overwrite the saved CV');
    await selectLanguage('id');
    await page.getByText('Gagal menyimpan', { exact: true }).waitFor();
    await page.getByRole('alert').filter({ hasText: 'Gunakan alamat HTTP atau HTTPS lengkap untuk setiap tautan.' }).waitFor();
    assert.equal(await page.getByLabel('Portofolio', { exact: true }).inputValue(), 'javascript:alert(0)', 'unsaved input survives both switches');
    assert.deepEqual(await readCv(cvId), stillStored);
    await selectLanguage('en');
    await page.getByRole('alert').filter({ hasText: 'Enter a full HTTP or HTTPS address for each link.' }).waitFor();
    await fill('Portfolio', 'https://example.com/fixed');
    await page.getByText('Saved', { exact: true }).waitFor();
    const beforeReload = await readCv(cvId);
    assert.equal(beforeReload.profile.summary, pendingSummary);
    assert.equal(beforeReload.profile.portfolio, 'https://example.com/fixed');
    assert.deepEqual(beforeReload.experiences.map(item => item.id), original.experiences.map(item => item.id));
    assert.deepEqual(beforeReload.educations.map(item => item.id), original.educations.map(item => item.id));
    assert.deepEqual(beforeReload.projects.map(item => item.id), original.projects.map(item => item.id));
    assert.deepEqual(beforeReload.certifications.map(item => item.id), original.certifications.map(item => item.id));

    const previewAtReload = await page.locator('.carkit-cv-paper').innerText();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.getByLabel('Professional summary', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('Professional summary', { exact: true }).inputValue(), pendingSummary);
    assert.equal(await page.getByLabel('Portfolio', { exact: true }).inputValue(), 'https://example.com/fixed');
    assert.equal(await page.locator('.carkit-cv-paper').innerText(), previewAtReload);
    assert.deepEqual(await readCv(cvId), beforeReload);

    await page.evaluate(async ({ id, updatedAt }) => {
      const open = indexedDB.open('castud');
      const database = await new Promise((resolve, reject) => {
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        const transaction = database.transaction('cvs', 'readwrite');
        const store = transaction.objectStore('cvs');
        const cv = store.get(id);
        cv.onsuccess = () => store.put({ ...cv.result, updatedAt });
        await new Promise((resolve, reject) => {
          transaction.oncomplete = resolve;
          transaction.onerror = () => reject(transaction.error);
        });
      } finally { database.close(); }
    }, { id: cvId, updatedAt: Date.UTC(2024, 4, 15, 5, 6) });
    await page.getByRole('navigation', { name: 'Main navigation', exact: true }).getByRole('link', { name: 'CV Builder', exact: true }).click();
    await page.getByRole('heading', { name: 'CV Builder', exact: true }).waitFor();
    const cvLink = page.locator('.carkit-cv-library a').filter({ hasText: 'CV Bahasa Campuran' });
    await cvLink.waitFor();
    assert.match(await cvLink.innerText(), /Updated.*15 May 2024/);
    await selectLanguage('id');
    await page.getByRole('heading', { name: 'Pembuat CV', exact: true }).waitFor();
    assert.match(await cvLink.innerText(), /Diperbarui.*15 Mei 2024/);
    assert.equal(await cvLink.innerText().then(text => text.includes('CV Bahasa Campuran')), true);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  } finally {
    await browser?.close();
    await server.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 4 });
  }
});
