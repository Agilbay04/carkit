import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { CarkitDB } from '../src/db.ts';

// Resolve Vite-style extensionless TypeScript imports when testing on Node (same approach as tests/pdf.test.mjs).
registerHooks({ resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes('/src/features/jobs/') && /^\.\/[\w.-]+$/.test(specifier) && !specifier.endsWith('.ts')) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
} });
const { jobsDictionary, jobsText, fillJobsText } = await import('../src/features/jobs/jobs-text.ts');
const { JOB_STATUSES, JOB_STATUS_LABELS, jobStatusLabels, JobInputError, jobInputErrorMessage, saveJob, moveJob, loadJobs } = await import('../src/features/jobs/jobs-data.ts');
const { jobsCsv, jobsCsvHeader } = await import('../src/features/jobs/jobs-view.ts');

const record = {
  id: 'a1', company: 'PT Contoh, "Nusantara"', position: 'Analis Data', status: 'interview', updatedAt: 3,
  appliedDate: '2026-03-04', interviewDate: '2026-03-11', salaryRange: 'Rp6–8 juta', jobUrl: 'https://example.org/lowongan', notes: '=HYPERLINK("x")',
};
const cvId = '9c563388-680c-4e34-840b-7d30ffb87922';
const cvs = new Map([[cvId, 'CV Lamaran Analis']]);
const linked = { ...record, cvId };

test('every Job Tracker string exists in both Indonesian and English', () => {
  const id = Object.keys(jobsDictionary.id).sort();
  const en = Object.keys(jobsDictionary.en).sort();
  assert.ok(id.length >= 80);
  assert.deepEqual(en, id);
  for (const key of id) {
    for (const lang of ['id', 'en']) {
      const value = jobsDictionary[lang][key];
      assert.equal(typeof value, 'string');
      assert.ok(value.trim().length > 0, `${lang}:${key} is empty`);
    }
    // The Indonesian table is keyed by itself, so a key can never drift from its default text.
    assert.equal(jobsDictionary.id[key], key);
  }
});

test('placeholders agree across languages and user content is inserted verbatim', () => {
  const slots = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  for (const key of Object.keys(jobsDictionary.id)) {
    assert.deepEqual(slots(jobsDictionary.en[key]), slots(jobsDictionary.id[key]), key);
  }
  assert.equal(fillJobsText('id', '{shown} dari {total} lamaran', { shown: 2, total: 5 }), '2 dari 5 lamaran');
  assert.equal(fillJobsText('en', '{shown} dari {total} lamaran', { shown: 2, total: 5 }), '2 of 5 applications');
  const hostile = '<b>{company}</b> $&';
  assert.equal(fillJobsText('en', 'Ubah lamaran {position} di {company}', { position: hostile, company: 'PT Uji' }), `Edit the ${hostile} application at PT Uji`);
  // A missing or inherited key is never inserted (no prototype lookups); the slot stays visible instead.
  assert.equal(fillJobsText('id', '{count} lamaran', {}), '{count} lamaran');
  assert.equal(fillJobsText('en', '{count} lamaran', { toString: 'x' }), '{count} applications');
  assert.equal(fillJobsText('en', '{count} lamaran', { count: 0 }), '0 applications');
});

test('Indonesian is the default and unknown languages fall back to it', () => {
  for (const lang of [undefined, null, '', 'xx', 'EN', 'en-US', 'constructor', '__proto__']) {
    assert.equal(jobsText(lang)['Pelacak Lamaran'], 'Pelacak Lamaran', String(lang));
  }
  assert.equal(jobsText('en')['Pelacak Lamaran'], 'Job Tracker');
  assert.equal(jobsText('id')['Tambah lamaran'], 'Tambah lamaran');
});

test('status labels are translated for display while stored status IDs never change', () => {
  assert.deepEqual(JOB_STATUSES, ['wishlist', 'applied', 'screening', 'interview', 'offer', 'rejected']);
  assert.deepEqual(jobStatusLabels('id'), { wishlist: 'Incaran', applied: 'Dilamar', screening: 'Seleksi', interview: 'Wawancara', offer: 'Tawaran', rejected: 'Ditolak' });
  assert.deepEqual(jobStatusLabels('en'), { wishlist: 'Wishlist', applied: 'Applied', screening: 'Screening', interview: 'Interview', offer: 'Offer', rejected: 'Rejected' });
  assert.deepEqual(jobStatusLabels('id'), JOB_STATUS_LABELS);
  assert.deepEqual(jobStatusLabels('xx'), jobStatusLabels('id'));
  assert.notDeepEqual(jobStatusLabels('en'), jobStatusLabels('id'));
  for (const status of JOB_STATUSES) assert.equal(jobsText('en')[jobStatusLabels('id')[status]], jobStatusLabels('en')[status]);
});

test('validation and lookup errors carry keys that render in either language', async () => {
  const draft = { company: '   ', position: 'Staf', status: 'wishlist' };
  const capture = async promise => { try { await promise; } catch (error) { return error; } assert.fail('expected a JobInputError'); };
  const required = await capture(saveJob({}, draft));
  assert.ok(required instanceof JobInputError);
  assert.equal(required.name, 'JobInputError');
  assert.equal(required.message, 'Perusahaan: wajib diisi.');
  assert.equal(jobInputErrorMessage(required, 'id'), 'Perusahaan: wajib diisi.');
  assert.equal(jobInputErrorMessage(required, 'en'), 'Company: is required.');
  assert.equal(jobInputErrorMessage({ key: 'CV tidak ditemukan. Pilih CV lain atau lepas tautan.' }, 'en'), 'CV not found. Choose another CV or remove the link.');
  assert.equal(jobInputErrorMessage({ key: 'Lamaran tidak ditemukan.' }, 'en'), 'Application not found.');
  assert.equal(jobInputErrorMessage({ key: 'Status lamaran tidak valid.' }, 'xx'), 'Status lamaran tidak valid.');
});

test('a non-ASCII record is stored, reloaded and moved byte-for-byte in either language', async () => {
  const store = new CarkitDB(crypto.randomUUID());
  try {
    const input = { company: '  PT Contoh, "Nusantara"  ', position: 'Analis Data — ★', status: 'applied', notes: '<b>Catatan</b> é ①', appliedDate: '2026-03-04' };
    const id = await saveJob(store, input);
    await moveJob(store, id, 'interview');
    const [job] = (await loadJobs(store)).jobs;
    assert.equal(job.company, 'PT Contoh, "Nusantara"');
    assert.equal(job.position, 'Analis Data — ★');
    assert.equal(job.notes, '<b>Catatan</b> é ①');
    assert.equal(job.appliedDate, '2026-03-04');
    assert.equal(job.status, 'interview');
    // Only the drafted fields hold values; optional fields are explicit `undefined` and survive untouched.
    const defined = Object.entries(job).filter(([, value]) => value !== undefined).map(([key]) => key).sort();
    assert.deepEqual(defined, ['appliedDate', 'company', 'id', 'notes', 'position', 'status', 'updatedAt']);
    for (const key of ['cvId', 'interviewDate', 'jobUrl', 'salaryRange']) assert.equal(job[key], undefined);
  } finally { await store.delete(); }
});

test('CSV headers and status labels follow the language; record cells stay exactly as stored', () => {
  assert.deepEqual(jobsCsvHeader(jobsText('id')), ['Perusahaan', 'Posisi', 'Status', 'Tautan lowongan', 'Tanggal melamar', 'Tanggal wawancara', 'Kisaran gaji', 'CV tertaut', 'Catatan']);
  assert.deepEqual(jobsCsvHeader(jobsText('en')), ['Company', 'Position', 'Status', 'Job link', 'Date applied', 'Interview date', 'Salary range', 'Linked CV', 'Notes']);
  const id = jobsCsv([linked], cvs, jobStatusLabels('id'));
  const en = jobsCsv([linked], cvs, jobStatusLabels('en'), 'en');
  assert.equal(id.split('\r\n')[0], jobsCsvHeader(jobsText('id')).map(cell => `"${cell}"`).join(','));
  assert.equal(en.split('\r\n')[0], jobsCsvHeader(jobsText('en')).map(cell => `"${cell}"`).join(','));
  // Same record, same escaping: only the header and the status label differ.
  assert.equal(id.split('\r\n')[1], '"PT Contoh, ""Nusantara""","Analis Data","Wawancara","https://example.org/lowongan","2026-03-04","2026-03-11","Rp6–8 juta","CV Lamaran Analis","\'=HYPERLINK(""x"")"');
  assert.equal(en.split('\r\n')[1], '"PT Contoh, ""Nusantara""","Analis Data","Interview","https://example.org/lowongan","2026-03-04","2026-03-11","Rp6–8 juta","CV Lamaran Analis","\'=HYPERLINK(""x"")"');
  for (const lang of [undefined, 'xx', 'id']) assert.equal(jobsCsv([linked], cvs, jobStatusLabels('id'), lang), id);
  for (const lang of ['en']) assert.ok(jobsCsv([], new Map(), jobStatusLabels('en'), lang).endsWith('\r\n') && jobsCsv([], new Map(), jobStatusLabels('en'), lang).split('\r\n').length === 2);
});

test('formula guard and quoting behave identically in both languages', () => {
  const guarded = ['=1+1', '+62 812', '-100', '@cmd', '  =2+2', '\ttext', '\rtext', '\ntext', '＝1+1', '\uFEFF@x'];
  for (const value of guarded) {
    for (const lang of ['id', 'en']) {
      const csv = jobsCsv([{ ...record, notes: value, cvId }], new Map([[cvId, value]]), jobStatusLabels(lang), lang);
      assert.ok(csv.endsWith(`"'${value}","'${value}"\r\n`), `${lang} ${JSON.stringify(value)}`);
    }
  }
  const crlf = jobsCsv([{ ...record, notes: 'Baris 1\r\nBaris 2, "kutipan"' }], new Map(), jobStatusLabels('en'), 'en');
  assert.ok(crlf.includes('"Baris 1\r\nBaris 2, ""kutipan"""\r\n'));
  assert.equal(crlf.split('\r\n')[0].split('","').length, 9);
});
