import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CarkitDB, snapshot, validateBackup } from '../src/db.ts';

async function withDb(run) {
  const store = new CarkitDB(crypto.randomUUID());
  try { await run(store); } finally { await store.delete(); }
}

const repository = () => import('../src/features/cv/repository.ts');

test('CV rejects future months and years and malformed contact data', () => withDb(async store => {
  const {createCV,writeCV}=await repository();
  const cv=await createCV(store);
  await assert.rejects(writeCV({...cv,profile:{...cv.profile,phone:'abc1234567'}},store),{code:'invalidContact'});
  await assert.rejects(writeCV({...cv,profile:{...cv.profile,email:'invalid@'}},store),{code:'invalidContact'});
  await assert.rejects(writeCV({...cv,certifications:[{id:crypto.randomUUID(),name:'Example',issuer:'Example',year:'2999'}]},store),{code:'invalidYear'});
  await assert.rejects(writeCV({...cv,experiences:[{id:crypto.randomUUID(),company:'Example',role:'Engineer',location:'',highlights:[],isCurrent:true,startDate:'2999-01'}]},store),{code:'invalidYear'});
  await writeCV({...cv,profile:{...cv.profile,phone:'+62 812-3456-7890',email:'ayu@example.com'},educations:[{id:crypto.randomUUID(),institution:'Contoh',degree:'',fieldOfStudy:'',graduationYear:'2099'}]},store);
  assert.equal((await store.cvs.get(cv.id)).educations[0].graduationYear,'2099');
}));

test('creates a blank backup-compatible CV and persists an edit', () => withDb(async store => {
  const { createCV, writeCV } = await repository();
  const cv = await createCV(store);
  assert.equal(cv.profile.fullName, '');
  assert.equal(cv.title, '', 'the display fallback can localize without turning it into user content');
  assert.equal(validateBackup(await snapshot(store)).data.cvs[0].title, '');
  await writeCV({ ...cv, title: 'CV Analis' }, store);
  assert.equal(validateBackup(await snapshot(store)).data.cvs[0].title, 'CV Analis');
}));

test('duplicating in English preserves the source and uses a localized generated title', () => withDb(async store => {
  const { createCV, writeCV, duplicateCV } = await repository();
  const cv = await createCV(store);
  await writeCV({ ...cv, title: 'Judul pilihan pengguna' }, store);
  const options = { untitledTitle: 'Untitled CV', copySuffix: ' (copy)' };
  const copy = await duplicateCV(cv.id, store, options);
  assert.equal(copy.title, 'Judul pilihan pengguna (copy)');
  assert.equal((await store.cvs.get(cv.id)).title, 'Judul pilihan pengguna');
  const blank = await createCV(store);
  assert.equal((await duplicateCV(blank.id, store, options)).title, 'Untitled CV (copy)');
  assert.equal(validateBackup(await snapshot(store)).data.cvs.length, 4);
}));

test('duplicate gets new document and section IDs without relinking applications', () => withDb(async store => {
  const { createCV, writeCV, duplicateCV } = await repository();
  const cv = await createCV(store);
  const project = { id: crypto.randomUUID(), name: 'Contoh', description: '' };
  await writeCV({ ...cv, projects: [project] }, store);
  const application = { id: crypto.randomUUID(), company: 'Contoh', position: 'Staf', updatedAt: 1, status: 'wishlist', cvId: cv.id };
  await store.applications.add(application);
  const copy = await duplicateCV(cv.id, store);
  assert.notEqual(copy.id, cv.id);
  assert.notEqual(copy.projects[0].id, project.id);
  assert.equal(copy.projects[0].name, project.name);
  assert.equal((await store.applications.get(application.id)).cvId, cv.id);
}));

test('copy of a maximum-length title stays within the backup schema', () => withDb(async store => {
  const { createCV, writeCV, duplicateCV } = await repository();
  const cv = await createCV(store);
  await writeCV({ ...cv, title: 'X'.repeat(20_000) }, store);
  const copy = await duplicateCV(cv.id, store);
  assert.ok(copy.title.endsWith(' (salinan)'));
  assert.equal(validateBackup(await snapshot(store)).data.cvs.length, 2);
}));

test('delete rechecks the confirmed count and clears only matching application links', () => withDb(async store => {
  const { createCV, deleteCV } = await repository();
  const cv = await createCV(store);
  const other = await createCV(store);
  const app = { id: crypto.randomUUID(), company: 'Contoh', position: 'Staf', updatedAt: 1, status: 'wishlist', cvId: cv.id };
  const unrelated = { ...app, id: crypto.randomUUID(), cvId: other.id };
  await store.applications.bulkAdd([app, unrelated]);
  assert.deepEqual(await deleteCV(cv.id, 0, store), { deleted: false, count: 1 });
  assert.ok(await store.cvs.get(cv.id));
  assert.deepEqual(await deleteCV(cv.id, 1, store), { deleted: true });
  assert.equal(await store.cvs.get(cv.id), undefined);
  assert.equal((await store.applications.get(app.id)).cvId, undefined);
  assert.deepEqual(await store.applications.get(unrelated.id), unrelated);
}));

test('delete rolls back the unlink if the CV deletion fails', () => withDb(async store => {
  const { createCV, deleteCV } = await repository();
  const cv = await createCV(store);
  const app = { id: crypto.randomUUID(), company: 'Contoh', position: 'Staf', updatedAt: 1, status: 'wishlist', cvId: cv.id };
  await store.applications.add(app);
  store.cvs.hook('deleting', () => { throw new Error('write blocked'); });
  await assert.rejects(deleteCV(cv.id, 1, store), /write blocked/);
  assert.deepEqual(await store.applications.get(app.id), app);
  assert.ok(await store.cvs.get(cv.id));
}));

test('flush waits for an in-flight write then saves the newest edit', async () => {
  const { createAutosave } = await import('../src/features/cv/autosave.ts');
  const writes = [];
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  const save = createAutosave(async value => {
    writes.push(value);
    if (writes.length === 1) {
      started.resolve();
      await release.promise;
    }
  }, 60_000);
  save.stage('first');
  const flushed = save.flush();
  assert.equal(save.getStatus().kind, 'saving');
  await started.promise;
  save.stage('intermediate');
  save.stage('last');
  release.resolve();
  assert.equal(await flushed, true);
  assert.deepEqual(writes, ['first', 'last']);
  assert.equal(save.getStatus().kind, 'saved');
});

test('failed autosave stays dirty until explicit retry succeeds', async () => {
  const { createAutosave } = await import('../src/features/cv/autosave.ts');
  let fails = true;
  const save = createAutosave(async () => { if (fails) throw new Error('disk unavailable'); }, 60_000);
  save.stage('unsaved');
  assert.equal(await save.flush(), false);
  assert.equal(save.hasPending(), true);
  assert.deepEqual(save.getStatus(), { kind: 'error', message: 'disk unavailable' });
  fails = false;
  assert.equal(await save.flush(), true);
  assert.equal(save.hasPending(), false);
});

test('autosave runs after the debounce without explicit flush', async () => {
  const { createAutosave } = await import('../src/features/cv/autosave.ts');
  const wrote = Promise.withResolvers();
  const save = createAutosave(async value => { wrote.resolve(value); }, 5);
  save.stage('old');
  save.stage('fresh');
  assert.equal(await wrote.promise, 'fresh');
  assert.equal(await save.flush(), true);
});

test('invalid edits cannot poison backups or resurrect a deleted CV', () => withDb(async store => {
  const { createCV, writeCV } = await repository();
  const cv = await createCV(store);
  await assert.rejects(writeCV({ ...cv, profile: { ...cv.profile, portfolio: 'javascript:alert(0)' } }, store), /HTTP/);
  const experience = { id: crypto.randomUUID(), company: '', role: '', location: '', startDate: '', isCurrent: false, highlights: [] };
  await assert.rejects(writeCV({ ...cv, experiences: [experience] }, store), /bulan/);
  assert.deepEqual(validateBackup(await snapshot(store)).data.cvs, [cv]);
  await store.cvs.delete(cv.id);
  await assert.rejects(writeCV(cv, store), /tidak tersedia/);
  assert.equal(await store.cvs.count(), 0);
}));

test('discard cancels a queued write and clears the error state', async () => {
  const { createAutosave } = await import('../src/features/cv/autosave.ts');
  let writes = 0;
  const save = createAutosave(async () => { writes++; throw new Error('invalid'); }, 10);
  save.stage('failed');
  assert.equal(await save.flush(), false);
  save.stage('queued');
  assert.equal(save.discard(), true);
  assert.equal(await save.flush(), true);
  assert.equal(save.getStatus().kind, 'saved');
  assert.equal(writes, 1);
});