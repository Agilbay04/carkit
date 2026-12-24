import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Resolve Vite-style extensionless TypeScript imports when testing on Node (same approach as tests/pdf.test.mjs).
registerHooks({ resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes('/src/features/jobs/') && /^\.\/[\w.-]+$/.test(specifier) && !specifier.endsWith('.ts')) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
} });

// Imported after the hook is registered: static imports would resolve before registerHooks() runs.
const { filterJobs, jobMetrics, jobsCsv: serialize } = await import('../src/features/jobs/jobs-view.ts');
const { JOB_STATUS_LABELS } = await import('../src/features/jobs/jobs-data.ts');

const jobsCsv = (jobs, titles = new Map()) => serialize(jobs, titles, JOB_STATUS_LABELS);

const jobs = [
  {id:'1', company:'Nusantara',position:'Desainer',status:'interview',updatedAt:1,notes:'tidak dicari'},
  {id:'2', company:'Contoh',position:'Analis Senior',status:'offer',updatedAt:2},
  {id:'3', company:'Nusantara',position:'Analis',status:'wishlist',updatedAt:3},
];

test('combines status with trimmed, case-insensitive search on company and position only', () => {
  assert.deepEqual(filterJobs(jobs,'  NUSANTARA ','interview').map(x => x.id), ['1']);
  assert.deepEqual(filterJobs(jobs,'analis','all').map(x => x.id), ['2','3']);
  assert.deepEqual(filterJobs(jobs,'tidak dicari','all'), []);
});

test('computes counts from the supplied data, including an empty dataset', () => {
  assert.deepEqual(jobMetrics(jobs), {total:3, interview:1, offer:1});
  assert.deepEqual(jobMetrics([]), {total:0, interview:0, offer:0});
});

test('exports only the filtered rows with quoted commas, quotes, newlines and linked CV title', () => {
  const selected = filterJobs([{...jobs[0], company:'Contoh, "Satu"', notes:'Baris 1\r\nBaris 2', cvId:'cv'}, jobs[1]], '', 'interview');
  const csv = jobsCsv(selected, new Map([['cv', 'CV contoh']]));
  assert.match(csv, /^"Perusahaan","Posisi","Status",/);
  assert.match(csv, /\r\n"Contoh, ""Satu""","Desainer","Wawancara",/);
  assert.match(csv, /"CV contoh","Baris 1\r\nBaris 2"\r\n$/);
  assert.doesNotMatch(csv, /Analis Senior/);
});

test('neutralizes spreadsheet formula starters, including leading whitespace, control characters and fullwidth operators', () => {
  const guarded = ['=1+1', '+62', '-100', '@cmd', '  =2+2', '\ttext', '\rtext', '\ntext', '＝1+1', '\uFEFF@x'];
  for (const value of guarded) {
    const csv = jobsCsv([{...jobs[0], notes:value, cvId:'cv'}], new Map([['cv', value]]));
    assert.ok(csv.endsWith(`"'${value}","'${value}"\r\n`), JSON.stringify(value));
  }
  assert.ok(jobsCsv([{...jobs[0], notes:'wajar - 100'}]).endsWith('"wajar - 100"\r\n'));
});
