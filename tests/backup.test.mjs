import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CarkitDB, snapshot, restore, reset, merge, validateBackup } from '../src/db.ts';
const cv = {id: '9c563388-680c-4e34-840b-7d30ffb87922', title: 'CV contoh', updatedAt: 1, profile:{fullName:'',email:'',phone:'',location:'',summary:''}, experiences:[],educations:[],skills:[]};
const job = {id:'ecc383f5-c866-4145-aa58-84734ba6bbfa',company:'Contoh',position:'Staf',status:'wishlist',cvId:cv.id,updatedAt:1};
const payload = {app:'castud',schemaVersion:1,exportedAt:1,data:{cvs:[cv],applications:[job]}};
const withDb = async (fn) => {const db=new CarkitDB(crypto.randomUUID()); try {await fn(db);} finally {await db.delete();}};
const empty = {cvs:[],applications:[],letters:[],signatures:[],citations:[]};
const expected = {...empty,...payload.data};
test('restore preserves CV and linked application across a database reopen', () => withDb(async db => {
  await restore(db,payload); const name=db.name; db.close(); const reopened=new CarkitDB(name);
  try {assert.deepEqual((await snapshot(reopened)).data,expected);} finally {reopened.close();}
}));
test('invalid backup does not replace existing records', () => withDb(async db => {
  await restore(db,payload);
  await assert.rejects(restore(db,{...payload,data:{cvs:[],applications:[job]}}));
  await assert.rejects(restore(db,{...payload,data:{cvs:[cv,cv],applications:[]}}));
  assert.deepEqual((await snapshot(db)).data,expected);
}));
test('failed write rolls back transaction after old tables were cleared', () => withDb(async db => {
  await restore(db,payload);
  const reject = () => {throw new Error('forced write failure');};
  db.applications.hook('creating',reject);
  await assert.rejects(restore(db,payload),/forced write failure/);
  assert.deepEqual((await snapshot(db)).data,expected);
}));
test('reset clears all career tables', () => withDb(async db => {
  await restore(db,payload); await reset(db);
  assert.deepEqual((await snapshot(db)).data,empty);
}));
test('legacy citation data remains restorable without a citation UI', () => withDb(async db => {
  const citation={id:crypto.randomUUID(),type:'book',title:'Contoh',authors:[{literal:'Perpustakaan'}],createdAt:1};
  await restore(db,{...payload,schemaVersion:2,data:{...payload.data,citations:[citation]}});
  const saved=await snapshot(db);
  assert.equal(saved.schemaVersion,3);
  assert.deepEqual(saved.data.citations,[citation]);
  await restore(db,payload);
  assert.deepEqual((await snapshot(db)).data.citations,[]);
}));
test('backups from the previous castud brand remain valid and restore as carkit',()=>{
  const value=validateBackup({app:'castud',schemaVersion:3,exportedAt:1,data:empty});
  assert.equal(value.app,'carkit');
});
test('v3 round-trips letters and signatures together', () => withDb(async db => {
  const signature={id:crypto.randomUUID(),name:'Tanda tangan',image:'data:image/png;base64,iVBORw0KGgo=',width:200,height:80,createdAt:1,updatedAt:1};
  const fields={kind:'cover',fullName:'Ayu',email:'',phone:'',city:'',date:'',recipient:'',company:'',position:'',address:'',source:'',offerDate:'',startDate:'',salary:'',reference:'',body:'Isi surat',closing:'',language:'id',signatureId:signature.id,signatureImage:signature.image,signatureName:signature.name};
  const letter={id:crypto.randomUUID(),title:'Surat Ayu',fields,createdAt:1,updatedAt:1};
  await restore(db,{app:'castud',schemaVersion:3,exportedAt:1,data:{...empty,cvs:[cv],applications:[job],letters:[letter],signatures:[signature]}});
  const reopened=new CarkitDB(db.name);
  try {
    const saved=await snapshot(reopened);
  assert.equal(saved.app,'carkit');
    assert.deepEqual(saved.data.letters,[letter]);
    assert.deepEqual(saved.data.signatures,[signature]);
    assert.equal(saved.schemaVersion,3);
  } finally {reopened.close();}
}));
test('merge preserves existing records and imports independent linked data', () => withDb(async db => {
  await restore(db,payload);
  const extraCv={...cv,id:crypto.randomUUID()};
  const extraJob={...job,id:crypto.randomUUID(),cvId:extraCv.id};
  await merge(db,{...payload,data:{cvs:[extraCv],applications:[extraJob]}});
  const saved=(await snapshot(db)).data;
  assert.equal(saved.cvs.length,2);
  assert.ok(saved.applications.some(x=>x.id===extraJob.id && x.cvId===extraCv.id));
}));
test('merge refuses colliding IDs without any partial additions', () => withDb(async db => {
  await restore(db,payload);
  await assert.rejects(merge(db,{...payload,data:{cvs:[{...cv,id:crypto.randomUUID()},cv],applications:[]}}),/ID/);
  assert.deepEqual((await snapshot(db)).data,expected);
}));
