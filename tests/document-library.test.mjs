import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CarkitDB } from '../src/db.ts';
import { createCV } from '../src/features/cv/repository.ts';

test('bulk CV deletion unlinks applications without deleting the applications',async()=>{
 const db=new CarkitDB(crypto.randomUUID());
 try{const cv=await createCV(db),other=await createCV(db);const job={id:crypto.randomUUID(),company:'Company',position:'Role',status:'applied',cvId:cv.id,updatedAt:1};await db.applications.add(job);
 await db.transaction('rw',db.cvs,db.applications,async()=>{await db.applications.where('cvId').anyOf([cv.id]).modify(record=>{delete record.cvId;record.updatedAt=2;});await db.cvs.bulkDelete([cv.id]);});
 assert.equal(await db.cvs.get(cv.id),undefined);assert.ok(await db.cvs.get(other.id));assert.equal((await db.applications.get(job.id))?.cvId,undefined);}
 finally{db.close();await db.delete();}
});
