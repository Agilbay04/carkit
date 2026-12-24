// Run against the Job Tracker harness (see tests/jobs-browser.config.ts):
//   JOBS_BASE=http://127.0.0.1:4327 JOBS_PLAYWRIGHT=/path/to/package.json node tests/jobs-browser.mjs
// Optional: JOBS_ARTIFACTS=/dir writes screenshots of each checked state.
//
// Two targets share the same scenario runner:
//  - harness (default): the real JobsPage inside the app's LanguageProvider, nothing else. The global preference is
//    set through localStorage['carkit:bahasa'], the key the navbar's ID/EN control writes. Skipped unless JOBS_BASE is set.
//  - full shell (JOBS_SHELL=1): the production/dev app; the suite clicks the ONE global ID/EN group in the navbar and
//    asserts the Job Tracker follows it. Skipped unless JOBS_SHELL_BASE is set.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { registerHooks } from 'node:module';

// Resolve Vite-style extensionless TypeScript imports when testing on Node (same approach as tests/pdf.test.mjs).
registerHooks({ resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes('/src/features/jobs/') && /^\.\/[\w.-]+$/.test(specifier) && !specifier.endsWith('.ts')) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
} });
const { fillJobsText } = await import('../src/features/jobs/jobs-text.ts');

const { chromium } = process.env.JOBS_PLAYWRIGHT ? createRequire(process.env.JOBS_PLAYWRIGHT)('playwright') : await import('playwright');
const artifacts = process.env.JOBS_ARTIFACTS;
const LANG_KEY = 'carkit:bahasa';

const FIXTURES = {
  cv: { id: '9c563388-680c-4e34-840b-7d30ffb87922', title: 'CV Lamaran Analis', updatedAt: 1, profile: { fullName: '', email: '', phone: '', location: '', summary: '' }, experiences: [], educations: [], skills: [] },
  untitledCv: { id: '3f1c2f4e-1d5b-4c47-9a58-0b7d2f6c1a90', title: '', updatedAt: 2, profile: { fullName: '', email: '', phone: '', location: '', summary: '' }, experiences: [], educations: [], skills: [] },
  jobs: [
    { id: 'job-nusantara', company: 'PT Nusantara Digital', position: 'Analis Data', status: 'interview', appliedDate: '2026-03-04', interviewDate: '2026-03-11', salaryRange: 'Rp6–8 juta', jobUrl: 'https://example.org/lowongan/analis', cvId: '9c563388-680c-4e34-840b-7d30ffb87922', notes: 'Catatan asli\r\nBaris kedua, "kutipan"', updatedAt: 30 },
    { id: 'job-cerah', company: 'CV Cerah, "Abadi"', position: 'Desainer Grafis', status: 'offer', appliedDate: '2026-02-19', updatedAt: 20 },
    { id: 'job-lokal', company: 'Koperasi Lokal', position: 'Staf Admin', status: 'wishlist', updatedAt: 10 },
  ],
};
const SNAPSHOT = JSON.stringify(FIXTURES.jobs);
const count = text => async n => { assert.ok((await text()).includes(n), `expected count text to contain "${n}"`); };

const TEXT = {
  id: { heading: 'Pelacak Lamaran', add: 'Tambah lamaran', search: 'Cari lamaran', status: 'Filter status', all: 'Semua status', table: 'Tabel', board: 'Kanban', csv: 'Ekspor hasil filter (CSV)', clear: 'Hapus filter', total: 'Total lamaran', interview: 'Wawancara', offer: 'Tawaran', applications: 'Daftar lamaran', editor: 'Tambah lamaran', save: 'Simpan lamaran', cancel: 'Batal', close: 'Tutup formulir lamaran', company: 'Perusahaan', position: 'Posisi', statusField: 'Status', applied: 'Tanggal melamar', notes: 'Catatan', linkedCv: 'CV tertaut', notLinked: 'Tidak ditautkan', untitled: 'CV tanpa judul', required: 'Perusahaan dan posisi wajib diisi.', isRequired: 'wajib diisi.', saved: 'Lamaran tersimpan.', deleted: 'Lamaran dihapus.', noResults: 'Tidak ada hasil', tryOther: 'Coba kata kunci atau status lain.', none: 'Belum ada lamaran', noneText: 'Tambahkan lowongan pertamamu, meski belum mengirim lamaran.', first: 'Catat lowongan pertama', move: 'Ubah status', edit: 'Ubah lamaran', laneEmpty: 'Belum ada lamaran di tahap ini', notSet: 'Belum ditetapkan', confirm: 'Hapus lamaran', yesDelete: 'Ya, hapus lamaran', deleteBtn: 'Hapus', csvReady: 'CSV disiapkan: 3 lamaran.', tableHeaders: ['Posisi', 'Perusahaan', 'Status', 'Tanggal melamar', 'CV tertaut'] },
  en: { heading: 'Job Tracker', add: 'Add application', search: 'Search applications', status: 'Filter by status', all: 'All statuses', table: 'Table', board: 'Board', csv: 'Export filtered results (CSV)', clear: 'Clear filters', total: 'Total applications', interview: 'Interview', offer: 'Offer', applications: 'Applications', editor: 'Add application', save: 'Save application', cancel: 'Cancel', close: 'Close application form', company: 'Company', position: 'Position', statusField: 'Status', applied: 'Date applied', notes: 'Notes', linkedCv: 'Linked CV', notLinked: 'Not linked', untitled: 'Untitled CV', required: 'Company and position are required.', isRequired: 'is required.', saved: 'Application saved.', deleted: 'Application deleted.', noResults: 'No results', tryOther: 'Try a different keyword or status.', none: 'No applications yet', noneText: 'Add your first job opening, even before you apply.', first: 'Record your first opening', move: 'Change the status of', edit: 'Edit the', laneEmpty: 'No applications in this stage', notSet: 'Not set', confirm: 'Delete the', yesDelete: 'Yes, delete application', deleteBtn: 'Delete', csvReady: 'CSV ready: 3 applications.', tableHeaders: ['Position', 'Company', 'Status', 'Date applied', 'Linked CV'] },
};

function watch(page, label) {
  const problems = [];
  page.on('pageerror', error => problems.push(`${label} pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') problems.push(`${label} console: ${message.text()}`); });
  return problems;
}
const noHorizontalOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

async function seed(page) {
  await page.evaluate(async fixtures => {
    await window.jobsQa.db.transaction('rw', window.jobsQa.db.cvs, window.jobsQa.db.applications, async () => {
      await window.jobsQa.db.cvs.clear(); await window.jobsQa.db.applications.clear();
      await window.jobsQa.db.cvs.bulkAdd(fixtures.cvs); await window.jobsQa.db.applications.bulkAdd(fixtures.jobs);
    });
  }, { cvs: [FIXTURES.cv, FIXTURES.untitledCv], jobs: FIXTURES.jobs });
}
const storedJobs = page => page.evaluate(() => window.jobsQa.db.applications.orderBy('updatedAt').reverse().toArray());
const mainText = page => page.locator('.jobs-page').innerText();
/** Accessible names are built from the feature's own dictionary, so the suite checks the real sentences, not a guess. */
const slots = (position, company) => ({ position, company });

/** Minimal RFC 4180 reader: enough to prove every exported cell round-trips. */
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; }
    else if (char === '\r' && text[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
    else cell += char;
  }
  return rows;
}

async function assertLocalized(page, lang) {
  const t = TEXT[lang];
  await page.getByRole('heading', { level: 1, name: t.heading, exact: true }).waitFor();
  const text = await mainText(page);
  for (const label of [t.total, t.interview, t.offer, t.applications, t.search, t.status, t.table, t.board, t.csv]) assert.ok(text.includes(label), `${lang}: missing "${label}"`);
  assert.equal(await page.locator('.jobs-page').getAttribute('lang'), lang);
  assert.equal(await page.locator('.jobs-page').getAttribute('data-language'), lang);
  // Column headings exist only when there are records; when the table is rendered they must be localized.
  const headers = await page.locator('.jobs-table thead th').allInnerTexts().then(all => all.map(cell => cell.replace(/[↑↓↕]/g, '').trim()));
  if (headers.length) assert.deepEqual(headers, [...t.tableHeaders,lang==='en'?'Actions':'Aksi']);
  const options = await page.locator('.jobs-filters select option').allTextContents();
  assert.deepEqual(options, lang === 'id' ? ['Semua status', 'Incaran', 'Dilamar', 'Seleksi', 'Wawancara', 'Tawaran', 'Ditolak'] : ['All statuses', 'Wishlist', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected']);
  // Empty-state and filter wording belong to this feature's own dictionary (the shell has no equivalent entries).
  if (!headers.length) {
    assert.ok(text.includes(t.none), `${lang}: empty-state title`);
    assert.ok(text.includes(t.noneText), `${lang}: empty-state text`);
    assert.equal((await page.locator('.jobs-empty .button').innerText()).trim(), t.first);
  }
}

/** Behavior that must be identical in both languages: records, counts, search, status filter, sorting, CSV escaping. */
async function assertBehavior(page, lang, shot) {
  const t = TEXT[lang];
  await seed(page);
  await assertLocalized(page, lang);
  // Records are shown exactly as stored, whatever the interface language.
  const table = page.locator('.jobs-table tbody');
  assert.deepEqual(await table.locator('tr td:first-child').allInnerTexts(), ['Analis Data', 'Desainer Grafis', 'Staf Admin']);
  assert.deepEqual(await table.locator('tr td:nth-child(2)').allInnerTexts(), ['PT Nusantara Digital', 'CV Cerah, "Abadi"', 'Koperasi Lokal']);
  assert.deepEqual(await table.locator('.jobs-status').allInnerTexts(), lang === 'id' ? ['Wawancara', 'Tawaran', 'Incaran'] : ['Interview', 'Offer', 'Wishlist']);
  assert.equal(await page.locator('.jobs-metrics dd').allInnerTexts().then(all => all.join(',')), '3,1,1');
  await count(() => page.locator('.jobs-worklist-head p').innerText())(lang === 'id' ? '3 lamaran' : '3 applications');
  await shot(`${lang}-table`);
  assert.equal(JSON.stringify(await storedJobs(page)), SNAPSHOT, 'rendering must not alter stored records');

  // Sorting: same column, same order in both languages; aria-sort reflects it.
  const company = page.getByRole('columnheader', { name: new RegExp(t.tableHeaders[1]) });
  await company.getByRole('button').click();
  assert.equal(await company.getAttribute('aria-sort'), 'ascending');
  assert.deepEqual(await table.locator('tr td:nth-child(2)').allInnerTexts(), ['CV Cerah, "Abadi"', 'Koperasi Lokal', 'PT Nusantara Digital']);
  await company.getByRole('button').click();
  assert.equal(await company.getAttribute('aria-sort'), 'descending');
  assert.deepEqual(await table.locator('tr td:nth-child(2)').allInnerTexts(), ['PT Nusantara Digital', 'Koperasi Lokal', 'CV Cerah, "Abadi"']);
  await page.getByRole('columnheader', { name: new RegExp(`^${t.tableHeaders[0]}`) }).getByRole('button').click();
  assert.deepEqual(await table.locator('tr td:first-child').allInnerTexts(), ['Analis Data', 'Desainer Grafis', 'Staf Admin']);

  // Search (case-insensitive on company and position, never on notes) combined with the status filter.
  const search = page.locator('.jobs-filters input[type=search]');
  const filter = page.locator('.jobs-filters select');
  // Both controls are named by their visible, localized <label> text.
  const labelText = node => [...node.labels[0].childNodes].filter(child => child.nodeType === 3).map(child => child.textContent).join('').trim();
  assert.equal(await search.evaluate(labelText), t.search);
  assert.equal(await filter.evaluate(labelText), t.status);
  const shownPositions = () => table.locator('tr td:first-child').allInnerTexts();
  await search.fill('NUSANTARA');
  assert.deepEqual(await shownPositions(), ['Analis Data']);
  await count(() => page.locator('.jobs-worklist-head p').innerText())(lang === 'id' ? '1 dari 3 lamaran' : '1 of 3 applications');
  await search.fill('kutipan');
  assert.deepEqual(await shownPositions(), []);
  assert.ok((await page.locator('.jobs-empty').innerText()).includes(t.noResults));
  assert.ok((await page.locator('.jobs-empty').innerText()).includes(t.tryOther));
  await shot(`${lang}-no-results`);
  await page.locator('.jobs-empty').getByRole('button', { name: t.clear, exact: true }).click();
  assert.equal(await search.inputValue(), '');
  await search.fill('  analis ');
  assert.deepEqual(await shownPositions(), ['Analis Data']);
  await filter.selectOption('offer');
  assert.deepEqual(await shownPositions(), []);
  await filter.selectOption('interview');
  assert.deepEqual(await shownPositions(), ['Analis Data']);
  await page.locator('.jobs-filters').getByRole('button', { name: t.clear, exact: true }).click();
  assert.equal(await filter.inputValue(), 'all');
  assert.equal((await shownPositions()).length, 3);
  assert.equal(JSON.stringify(await storedJobs(page)), SNAPSHOT, 'filtering and sorting must not alter stored records');

  // CSV export of the filtered rows: localized header and status, verbatim records, formula guard intact.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: t.csv, exact: true }).click();
  const file = await download;
  assert.equal(file.suggestedFilename(), 'carkit-lamaran.csv');
  const csv = await readFile(await file.path(), 'utf8');
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  const header = lines[0].split('","').map(cell => cell.replaceAll('"', ''));
  assert.deepEqual(header, lang === 'id' ? ['Perusahaan', 'Posisi', 'Status', 'Tautan lowongan', 'Tanggal melamar', 'Tanggal wawancara', 'Kisaran gaji', 'CV tertaut', 'Catatan'] : ['Company', 'Position', 'Status', 'Job link', 'Date applied', 'Interview date', 'Salary range', 'Linked CV', 'Notes']);
  assert.ok(csv.endsWith('\r\n'));
  assert.deepEqual(parseCsv(csv.slice(1)), [
    header,
    lang === 'id'
      ? ['PT Nusantara Digital', 'Analis Data', 'Wawancara', 'https://example.org/lowongan/analis', '2026-03-04', '2026-03-11', 'Rp6–8 juta', 'CV Lamaran Analis', 'Catatan asli\r\nBaris kedua, "kutipan"']
      : ['PT Nusantara Digital', 'Analis Data', 'Interview', 'https://example.org/lowongan/analis', '2026-03-04', '2026-03-11', 'Rp6–8 juta', 'CV Lamaran Analis', 'Catatan asli\r\nBaris kedua, "kutipan"'],
    ['CV Cerah, "Abadi"', 'Desainer Grafis', lang === 'id' ? 'Tawaran' : 'Offer', '', '2026-02-19', '', '', '', ''],
    ['Koperasi Lokal', 'Staf Admin', lang === 'id' ? 'Incaran' : 'Wishlist', '', '', '', '', '', ''],
  ], 'every cell round-trips: commas, quotes and CRLF inside a quoted field survive');
  const row = position => lines.find(line => line.includes(`"${position}"`));
  assert.ok(row('Analis Data').startsWith(lang === 'id' ? '"PT Nusantara Digital","Analis Data","Wawancara"' : '"PT Nusantara Digital","Analis Data","Interview"'), row('Analis Data'));
  assert.ok(csv.includes('"Catatan asli\r\nBaris kedua, ""kutipan"""'), 'quotes and CRLF inside notes stay escaped in the raw file');
  assert.ok(row('Desainer Grafis').startsWith('"CV Cerah, ""Abadi""","Desainer Grafis"'));
  assert.ok((await page.locator('.jobs-success').innerText()).trim(), t.csvReady);
}

/** The editor dialog and every field, in the current language. */
async function assertEditor(page, lang, shot) {
  const t = TEXT[lang];
  await page.getByRole('button', { name: t.add, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: t.editor });
  await dialog.waitFor();
  const labels = await dialog.locator('label').evaluateAll(nodes => nodes.map(node => {
    const control = node.control;
    const own = [...node.childNodes].filter(child => child.nodeType === 3).map(child => child.textContent).join('').trim();
    const required = Boolean(node.querySelector('.jobs-required'));
    const spoken = node.querySelector('.jobs-sr')?.textContent ?? null;
    return { text: own + (required ? ' *' : ''), name: control.name || control.parentElement.querySelector('input[type=hidden]')?.name, placeholder: control.placeholder ?? '', spoken };
  }));
  const expected = lang === 'id'
    ? [['Perusahaan *', 'company', 'Contoh: PT Nusantara Digital'], ['Posisi *', 'position', 'Contoh: Analis Data Magang'], ['Status', 'status', ''], ['Kisaran gaji', 'salaryRange', '6000000'], ['Gaji maksimum','salaryMax','8000000'], ['Mata uang','salaryCurrency',''], ['Tanggal melamar', 'appliedDate', ''], ['Tanggal wawancara', 'interviewDate', ''], ['Tautan lowongan', 'jobUrl', 'https://…'], ['CV tertaut', 'cvId', ''], ['Surat lamaran tertaut','letterId',''], ['Catatan', 'notes', 'Simpan catatan, nama perekrut, atau hasil wawancara.']]
    : [['Company *', 'company', 'e.g. Nusantara Digital Ltd'], ['Position *', 'position', 'e.g. Data Analyst Intern'], ['Status', 'status', ''], ['Salary range', 'salaryRange', '6000000'], ['Maximum salary','salaryMax','8000000'], ['Currency','salaryCurrency',''], ['Date applied', 'appliedDate', ''], ['Interview date', 'interviewDate', ''], ['Job link', 'jobUrl', 'https://…'], ['Linked CV', 'cvId', ''], ['Linked cover letter','letterId',''], ['Notes', 'notes', 'Save notes, the recruiter’s name, or how the interview went.']];
  assert.deepEqual(labels.map(label => [label.text, label.name, label.placeholder]), expected);
  // Required fields: a decorative asterisk plus a localized word for assistive technology, only on company and position.
  assert.deepEqual(labels.map(label => label.spoken), [lang === 'id' ? 'Wajib' : 'Required', lang === 'id' ? 'Wajib' : 'Required', ...Array(expected.length-2).fill(null)]);
  assert.ok(labels[0].text.endsWith(' *') && labels[1].text.endsWith(' *') && labels.slice(2).every(label => !label.text.includes('*')));
  assert.ok((await dialog.innerText()).includes(t.required));
  const cvOptions = await dialog.locator('select[name=cvId] option').allTextContents();
  assert.deepEqual(cvOptions, [t.notLinked, t.untitled, FIXTURES.cv.title], 'CVs are listed by last update; a CV without a title gets the localized placeholder');
  assert.equal(await dialog.locator('select[name=status]').inputValue(), 'wishlist', 'default status is the stored ID');
  assert.deepEqual(await dialog.locator('select[name=status] option').allTextContents(), lang === 'id' ? ['Incaran', 'Dilamar', 'Seleksi', 'Wawancara', 'Tawaran', 'Ditolak'] : ['Wishlist', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected']);
  assert.equal(await dialog.getAttribute('lang'), lang);
  // Form controls: legible (>=16px text, dark ink on a solid surface), consistent height, 44px+ targets.
  const controls = await dialog.locator('.jobs-fields :is(input:not([type=hidden]),select,textarea)').evaluateAll(nodes => nodes.map(node => {
    const style = getComputedStyle(node);
    return { name: node.name, height: node.getBoundingClientRect().height, font: parseFloat(style.fontSize), weight: Number(style.fontWeight), color: style.color, bg: style.backgroundColor, border: parseFloat(style.borderTopWidth), radius: parseFloat(style.borderTopLeftRadius), appearance: style.appearance };
  }));
  for (const control of controls) {
    assert.ok(control.height >= 44, `${lang} ${control.name} height ${control.height}`);
    assert.ok(control.font >= 16, `${lang} ${control.name} font ${control.font}`);
    assert.ok(control.weight >= 400 && control.weight <= 600, `${lang} ${control.name} weight ${control.weight}`);
    assert.ok(control.border >= 1 && control.radius >= 6, `${lang} ${control.name} border/radius`);
    assert.notEqual(control.bg, 'rgba(0, 0, 0, 0)', `${lang} ${control.name} needs a solid background`);
  }
  const ink = controls.map(control => control.color);
  assert.equal(new Set(ink).size, 1, 'all controls share one ink colour');
  const [r, g, b] = ink[0].match(/\d+/g).map(Number);
  const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? 'light');
  if (theme === 'dark') assert.ok(r + g + b > 540, `dark theme needs light ink, got ${ink[0]}`);
  else assert.ok(r + g + b < 300, `light theme needs dark ink, got ${ink[0]}`);
  const heights = new Set(controls.filter(control => control.name !== 'notes').map(control => Math.round(control.height)));
  assert.equal(heights.size, 1, `${lang}: text, date and select controls must share one height, got ${[...heights]}`);
  assert.equal(new Set(controls.filter(control=>['status','cvId','letterId','salaryCurrency'].includes(control.name)).map(control=>control.appearance)).size,1,'selects use the same shared appearance');
  await shot(`${lang}-editor`);
  for (const name of [t.cancel, t.save]) assert.ok((await dialog.getByRole('button', { name, exact: true }).boundingBox()).height >= 44, `${lang} ${name} target`);
  assert.ok((await dialog.getByRole('button', { name: t.close, exact: true }).boundingBox()).height >= 44);

  // Validation runs in the interface language (not the browser's native bubble) and nothing is stored.
  await dialog.getByRole('button', { name: t.save, exact: true }).click();
  const alert = dialog.getByRole('alert');
  await alert.waitFor();
  assert.ok((await alert.innerText()).includes(`${t.company}: ${t.isRequired}`), await alert.innerText());
  assert.equal((await storedJobs(page)).length, 3);

  // Save: user content with punctuation, non-ASCII and markup is stored and shown verbatim.
  const company = 'PT Uji <b>Terstruktur</b>, "Dua"';
  const position = 'Analis — Data ★';
  await dialog.locator('input[name=company]').fill(company);
  await dialog.locator('input[name=position]').fill(position);
  await dialog.locator('select[name=status]').selectOption('screening');
  await dialog.locator('input[name=appliedDate]').fill('2026-04-01');
  await dialog.locator('select[name=cvId]').selectOption(FIXTURES.cv.id);
  await dialog.locator('textarea[name=notes]').fill('Baris 1\nBaris 2');
  await dialog.getByRole('button', { name: t.save, exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.ok((await page.locator('.jobs-success').innerText()).includes(t.saved));
  const saved = (await storedJobs(page)).find(job => job.company === company);
  assert.deepEqual({ position: saved.position, status: saved.status, appliedDate: saved.appliedDate, cvId: saved.cvId, notes: saved.notes }, { position, status: 'screening', appliedDate: '2026-04-01', cvId: FIXTURES.cv.id, notes: 'Baris 1\nBaris 2' });
  const row = page.locator('.jobs-table tbody tr').filter({ hasText: position });
  assert.ok((await row.innerText()).includes(company), 'stored text is shown verbatim');
  assert.equal(await row.locator('b').count(), 0, 'record text is never interpreted as markup');
  assert.ok((await row.locator('.jobs-status').innerText()).includes(lang === 'id' ? 'Seleksi' : 'Screening'));
}

/** Status changes on the board and in the editor, plus the localized delete confirmation. */
async function assertBoardAndDelete(page, lang, shot) {
  const t = TEXT[lang];
  await page.getByRole('button', { name: t.board, exact: true }).click();
  const board = page.getByRole('region', { name: lang === 'id' ? 'Papan status lamaran' : 'Application status board' });
  await board.waitFor();
  assert.deepEqual(await board.locator('.jobs-lane header h3 .jobs-status').allInnerTexts(), lang === 'id' ? ['Incaran', 'Dilamar', 'Seleksi', 'Wawancara', 'Tawaran', 'Ditolak'] : ['Wishlist', 'Applied', 'Screening', 'Interview', 'Offer', 'Rejected']);
  assert.ok((await board.innerText()).includes(t.laneEmpty));
  assert.ok((await page.locator('.jobs-board-help').innerText()).startsWith(lang === 'id' ? 'Geser papan untuk melihat semua tahap.' : 'Scroll the board to see every stage.'));
  assert.ok((await page.locator('.jobs-board-help').innerText()).includes(lang === 'id' ? 'Seret kartu' : 'Drag a card'));
  assert.equal(await board.locator('select').count(),0);
  const card=board.locator('.jobs-board-card').filter({hasText:'Koperasi Lokal'});
  await card.locator('.jobs-card-menu').click();
  const actions=page.locator('dialog.confirm-dialog');await actions.waitFor();
  await page.keyboard.press('Escape');await actions.waitFor({state:'hidden'});
  await board.evaluate(el=>el.scrollLeft=0);
  await card.locator('.jobs-grip').scrollIntoViewIfNeeded();
  const grip=await card.locator('.jobs-grip').boundingBox(),lane=await board.locator('[data-stage=applied] header').boundingBox();
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();
  await page.mouse.move(lane.x+lane.width/2,lane.y+lane.height+30,{steps:12});await page.mouse.up();
  await board.locator('[data-stage=applied] .jobs-board-card').filter({hasText:'Koperasi Lokal'}).waitFor();
  assert.equal((await storedJobs(page)).find(job=>job.id==='job-lokal').status,'applied');

  await page.getByRole('button', { name: t.table, exact: true }).click();
  await page.getByRole('button', { name: fillJobsText(lang, 'Ubah lamaran {position} di {company}', slots('Analis Data', 'PT Nusantara Digital')), exact: true }).click();
  const dialog = page.getByRole('dialog', { name: lang === 'id' ? 'Ubah lamaran' : 'Edit application' });
  await dialog.waitFor();
  assert.equal(await dialog.locator('input[name=company]').inputValue(), 'PT Nusantara Digital');
  assert.equal(await dialog.locator('select[name=status]').inputValue(), 'interview');
  assert.equal(await dialog.locator('input[name=appliedDate]').inputValue(), '2026-03-04');
  // A textarea normalizes CRLF to LF when displaying (HTML spec); the stored value itself is untouched (checked below).
  assert.equal(await dialog.locator('textarea[name=notes]').inputValue(), 'Catatan asli\nBaris kedua, "kutipan"');
  assert.ok((await dialog.getByRole('link', { name: lang === 'id' ? 'Buka lowongan ↗' : 'Open job posting ↗' }).getAttribute('href')).startsWith('https://example.org/lowongan/analis'));
  await dialog.getByRole('button', { name: t.deleteBtn, exact: true }).click();
  assert.ok((await page.locator('dialog.confirm-dialog').innerText()).includes(lang === 'id' ? 'Hapus lamaran Analis Data di PT Nusantara Digital? CV tertaut tidak ikut dihapus.' : 'Delete the Analis Data application at PT Nusantara Digital? The linked CV is kept.'));
  await shot(`${lang}-delete-confirm`);
  await page.locator('dialog.confirm-dialog').getByRole('button', { name: lang === 'id' ? 'Kembali ke formulir' : 'Back to the form', exact: true }).click();
  assert.equal((await storedJobs(page)).length, 4, 'backing out of the confirmation deletes nothing (3 fixtures + the application saved by the editor step)');
  assert.equal((await storedJobs(page)).find(job => job.id === 'job-nusantara').notes, 'Catatan asli\r\nBaris kedua, "kutipan"', 'opening and backing out of the editor leaves the stored note byte-for-byte intact');
  await dialog.getByRole('button', { name: t.deleteBtn, exact: true }).click();
  await page.locator('dialog.confirm-dialog').getByRole('button', { name: t.yesDelete, exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
  assert.ok((await page.locator('.jobs-success').innerText()).includes(t.deleted));
  const remaining = (await storedJobs(page)).map(job => job.id);
  assert.ok(!remaining.includes('job-nusantara'), 'exactly the confirmed application is deleted');
  assert.ok(remaining.includes('job-cerah') && remaining.includes('job-lokal') && remaining.length === 3, `other records are untouched: ${remaining}`);
  assert.equal(await page.evaluate(() => window.jobsQa.db.cvs.get('9c563388-680c-4e34-840b-7d30ffb87922').then(Boolean)), true, 'the linked CV is kept');
}

async function assertEmptyStates(page, lang, shot) {
  const t = TEXT[lang];
  await page.evaluate(() => window.jobsQa.db.applications.clear());
  await page.locator('.jobs-empty h3').getByText(t.none, { exact: true }).waitFor();
  const text = await page.locator('.jobs-empty').innerText();
  assert.ok(text.includes(t.noneText));
  await shot(`${lang}-empty`);
  await page.getByRole('button', { name: t.first, exact: true }).click();
  await page.getByRole('dialog', { name: t.editor }).waitFor();
  await page.getByRole('dialog').getByRole('button', { name: t.cancel, exact: true }).click();
  await page.locator('.jobs-empty').waitFor();
  assert.equal(await page.getByRole('button', { name: t.csv, exact: true }).isDisabled(), true);
}

async function assertTargets(page, lang) {
  const t = TEXT[lang];
  const sizes = await page.locator('.jobs-page :is(button, input, select, textarea), .jobs-editor button').evaluateAll(nodes => nodes.filter(node => node.offsetParent).map(node => {
    const rect = node.getBoundingClientRect();
    return { label: (node.getAttribute('aria-label') || node.textContent || node.name || '').trim().slice(0, 40), w: rect.width, h: rect.height };
  }));
  const small = sizes.filter(size => size.h < 44 && !/—|↗|CV Lamaran Analis/.test(size.label));
  assert.deepEqual(small, [], `${lang}: interactive targets under 44px tall`);
  assert.ok(await noHorizontalOverflow(page), `${lang}: no horizontal page overflow`);
  return t;
}

async function run() {
  const browser = await chromium.launch();
  const report = [];
  try {
    const scenarios = process.env.JOBS_BASE ? ['harness'] : [];
    if (process.env.JOBS_SHELL_BASE) scenarios.push('shell');
    if (!scenarios.length) {
      console.log('SKIP: set JOBS_BASE (harness) and/or JOBS_SHELL_BASE (full app) to run the browser checks.');
      return;
    }
    for (const target of scenarios) {
      const base = target === 'shell' ? process.env.JOBS_SHELL_BASE : process.env.JOBS_BASE;
      for (const [label, width, height, theme] of [['desktop-light', 1280, 900, 'light'], ['desktop-dark', 1280, 900, 'dark'], ['mobile-light', 360, 800, 'light']]) {
        for (const initial of ['id', 'en']) {
          const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, acceptDownloads: true });
          // The only language input: the global preference the navbar's ID/EN control stores.
          await context.addInitScript(([key, lang, isShell]) => {
            if (!sessionStorage.getItem('jobs-qa-seeded')) { localStorage.setItem(key, lang); sessionStorage.setItem('jobs-qa-seeded', '1'); }
            if (isShell) return;
            const apply = () => { document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; };
            document.addEventListener('DOMContentLoaded', apply);
          }, [LANG_KEY, initial, target === 'shell']);
          const page = await context.newPage();
          const problems = watch(page, `${target} ${label} ${initial}`);
          const shot = async name => { if (artifacts) await page.screenshot({ path: join(artifacts, `jobs-${target}-${label}-${initial}-${name}.png`), fullPage: true }); };
          await page.goto(target === 'shell' ? new URL('#/lamaran', base).href : new URL('tests/jobs-browser-fixture.html', base).href);
          if (target === 'shell') await page.evaluate(() => { window.jobsQa = { db: null }; });
          await page.getByRole('heading', { level: 1, name: TEXT[initial].heading, exact: true }).waitFor({ timeout: 15_000 });
          // The Job Tracker renders no language control of its own, in either language.
          assert.equal(await page.locator('.jobs-page .language-switch, .jobs-page [data-testid=qa-language]').count(), 0);

          if (target === 'harness') {
            // Harness target: behaviour in the stored language, and again after the global preference changes elsewhere.
            const other = initial === 'id' ? 'en' : 'id';
            assert.equal(await page.evaluate(key => localStorage.getItem(key), LANG_KEY), initial);
            await assertBehavior(page, initial, shot);
            await assertEditor(page, initial, shot);
            await assertTargets(page, initial);
            await assertBoardAndDelete(page, initial, shot);
            await assertEmptyStates(page, initial, shot);
            // The navbar of the same app stores a different global preference (here written the way the navbar writes
            // it). A reload must render the Job Tracker in that language without touching a single record.
            await seed(page);
            await page.evaluate(key => localStorage.setItem(key, localStorage.getItem(key) === 'en' ? 'id' : 'en'), LANG_KEY);
            await page.reload();
            await page.getByRole('heading', { level: 1, name: TEXT[other].heading, exact: true }).waitFor({ timeout: 4_000 });
            await assertLocalized(page, other);
            assert.equal(JSON.stringify(await storedJobs(page)), SNAPSHOT, 'switching language must not alter stored records');
            await assertTargets(page, other);
          } else {
            // Full shell: exactly one ID/EN group, in the global navbar, and the Job Tracker follows it.
            const group = page.locator('.language-switch');
            assert.equal(await group.count(), 1, 'exactly one language control in the shell');
            assert.equal(await page.locator('.jobs-page .language-switch').count(), 0);
            assert.equal(await group.getByRole('button', { name: initial === 'id' ? 'Bahasa Indonesia' : 'English' }).getAttribute('aria-pressed'), 'true');
            assert.equal(await group.getByRole('button', { name: initial === 'id' ? 'English' : 'Bahasa Indonesia' }).getAttribute('aria-pressed'), 'false');
            await assertLocalized(page, initial);
            await shot('initial');
            const other = initial === 'id' ? 'en' : 'id';
            await group.getByRole('button', { name: other === 'en' ? 'English' : 'Bahasa Indonesia' }).click();
            await page.getByRole('heading', { level: 1, name: TEXT[other].heading, exact: true }).waitFor();
            await assertLocalized(page, other);
            assert.equal(await page.evaluate(key => localStorage.getItem(key), LANG_KEY), other, 'the navbar stores the preference');
            assert.equal(await page.evaluate(() => document.documentElement.lang), other);
            assert.equal(await page.title(), `${TEXT[other].heading} · carkit`);
            await shot('switched');
            await group.getByRole('button', { name: initial === 'en' ? 'English' : 'Bahasa Indonesia' }).click();
            await page.getByRole('heading', { level: 1, name: TEXT[initial].heading, exact: true }).waitFor();
            await assertLocalized(page, initial);
            await assertTargets(page, initial);
          }
          assert.deepEqual(problems, []);
          report.push(`${target} ${label} start=${initial}: OK`);
          await context.close();
        }
      }
    }
    for (const line of report) console.log('PASS', line);
  } catch (error) {
    // Keep the evidence of a failure: every open page's URL and visible Job Tracker text.
    for (const context of browser.contexts()) for (const page of context.pages()) {
      console.error(`--- ${page.url()}\n${(await page.locator('.jobs-page').innerText().catch(() => page.locator('body').innerText().catch(() => ''))).slice(0, 1500)}`);
    }
    throw error;
  } finally {
    await browser.close();
  }
}
await run();