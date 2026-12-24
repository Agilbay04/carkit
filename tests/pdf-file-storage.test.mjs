import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CarkitDB } from '../src/db.ts';

test('PDF input staging accepts real File objects without including them in document data',async()=>{
 const store=new CarkitDB(crypto.randomUUID());
 try{const file=new File(['%PDF-example'],'example.pdf',{type:'application/pdf'});const id=crypto.randomUUID();await store.files.put({id,file});const saved=await store.files.get(id);assert.equal(saved?.file.name,file.name);assert.equal(saved?.file.size,file.size);assert.equal(await store.files.count(),1);assert.equal(await store.cvs.count(),0);}
 finally{store.close();await store.delete();}
});
