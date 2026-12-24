import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CarkitDB, snapshot, validateBackup } from '../src/db.ts';
import { registerHooks } from 'node:module';

// Resolve Vite-style extensionless TypeScript imports when testing on Node (same approach as tests/pdf.test.mjs).
registerHooks({ resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes('/src/features/jobs/') && /^\.\/[\w.-]+$/.test(specifier) && !specifier.endsWith('.ts')) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
} });

// Imported after the hook is registered: static imports would resolve before registerHooks() runs.
const { saveJob, moveJob, deleteJob, loadJobs, jobPostingHref } = await import('../src/features/jobs/jobs-data.ts');

const cv = { id: '9c563388-680c-4e34-840b-7d30ffb87922', title: 'CV contoh', updatedAt: 1, profile: { fullName: '', email: '', phone: '', location: '', summary: '' }, experiences: [], educations: [], skills: [] };
const draft = {company: ' Contoh ', position: 'Staf', status: 'wishlist', cvId: cv.id, notes: '<b>Catatan</b>'};
const withDb = async fn => {
  const store = new CarkitDB(crypto.randomUUID());
  try { await store.cvs.add(cv); await fn(store); } finally { await store.delete(); }
};

test('creates a valid linked application and reloads it from IndexedDB', () => withDb(async store => {
  const id = await saveJob(store, draft);
  store.close();
  const reopened = new CarkitDB(store.name);
  try {
    const job = await reopened.applications.get(id);
    assert.equal(job.company, 'Contoh');
    assert.equal(job.cvId, cv.id);
    assert.equal(job.appliedDate, undefined);
    assert.equal(job.notes, draft.notes);
    assert.doesNotThrow(() => validateBackupResult(job));
  } finally { reopened.close(); }
}));

function validateBackupResult(job) {
  validateBackup({ app: 'castud', schemaVersion: 1, exportedAt: 1, data: { cvs: [cv], applications: [job] } });
}

test('edits, moves, unlinks and deletes without duplicating a job', () => withDb(async store => {
  const id = await saveJob(store, draft);
  await saveJob(store, {...draft, status: 'applied', position: 'Analis', appliedDate: '2026-11-20', cvId: ''}, id);
  await moveJob(store, id, 'interview');
  const [job] = (await snapshot(store)).data.applications;
  assert.equal(await store.applications.count(), 1);
  assert.equal(job.id, id);
  assert.equal(job.position, 'Analis');
  assert.equal(job.status, 'interview');
  assert.equal(job.cvId, undefined);
  await deleteJob(store, id);
  await assert.rejects(saveJob(store, draft, id), /tidak ditemukan/);
  assert.equal(await store.applications.count(), 0);
}));

test('rejects invalid inputs and missing CVs without altering the saved job', () => withDb(async store => {
  const id = await saveJob(store, draft);
  const original = await store.applications.get(id);
  for (const invalid of [{company: '   '}, {jobUrl: 'javascript:alert(1)'}, {interviewDate: '2026-02-30'}, {cvId: crypto.randomUUID()}, {status: 'unknown'}]) {
    await assert.rejects(saveJob(store, {...draft, ...invalid}, id));
  }
  await assert.rejects(moveJob(store, id, 'unknown'));
  await assert.rejects(moveJob(store, crypto.randomUUID(), 'offer'));
  assert.deepEqual(await store.applications.get(id), original);
}));

test('lists applications by last update alongside the available CV choices', () => withDb(async store => {
  await store.applications.bulkAdd([
    {...draft, id: crypto.randomUUID(), updatedAt: 1},
    {...draft, id: crypto.randomUUID(), updatedAt: 2},
  ]);
  const result = await loadJobs(store);
  assert.deepEqual(result.jobs.map(job => job.updatedAt), [2, 1]);
  assert.deepEqual(result.cvs.map(item => item.id), [cv.id]);
}));

test('turns only valid HTTP or HTTPS values into external job links', () => {
  assert.equal(jobPostingHref('HTTPS://example.org/posisi'), 'https://example.org/posisi');
  for (const url of ['javascript:alert(1)', 'data:text/plain,x', '//example.org', '/posisi', 'https://', 'https:example.org']) {
    assert.equal(jobPostingHref(url), undefined);
  }
});
