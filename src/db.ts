import { Dexie, type Table } from 'dexie';
import { z } from 'zod';

const id = z.uuid();
const timestamp = z.number().int().nonnegative();
const text = z.string().max(20_000);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const http = z.url({protocol: /^https?$/});
const png = z.string().max(2_000_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/);
const documentStyle=z.strictObject({theme:z.enum(['classic','modern','compact']),font:z.enum(['sans','serif','mono','georgia','verdana','calibri'])});
export type DocumentStyle=z.infer<typeof documentStyle>;
const cv = z.strictObject({id, title:text, updatedAt:timestamp, style:documentStyle.optional(),
  profile:z.strictObject({fullName:text,email:text,phone:text,location:text,summary:text,linkedin:http.optional(),portfolio:http.optional()}),
  experiences:z.array(z.strictObject({id,company:text,role:text,location:text,startDate:month,endDate:month.optional(),isCurrent:z.boolean(),highlights:z.array(text)}).refine(x=>!x.isCurrent || !x.endDate)),
  educations:z.array(z.strictObject({id,institution:text,degree:text,fieldOfStudy:text,graduationYear:text,gpa:text.optional()})),
  skills:z.array(text), projects:z.array(z.strictObject({id,name:text,link:http.optional(),description:text})).optional(),
  certifications:z.array(z.strictObject({id,name:text,issuer:text,year:text})).optional(),
});
const application = z.strictObject({id,company:text,position:text,status:z.enum(['wishlist','applied','screening','interview','offer','rejected']),
  jobUrl:http.optional(),appliedDate:z.iso.date().optional(),interviewDate:z.iso.date().optional(),salaryRange:text.optional(),salaryMax:text.optional(),salaryCurrency:z.string().regex(/^[A-Z]{3}$/).optional(),letterId:id.optional(),cvId:id.optional(),notes:text.optional(),updatedAt:timestamp,
});
// Kept only so existing local data and v2 backups can be restored after the citation module was removed.
const author = z.union([z.strictObject({family:text,given:text.optional()}),z.strictObject({literal:text})]);
const citation = z.strictObject({id,type:z.enum(['book','journal','website']),title:text,authors:z.array(author),year:text.optional(),
  source:text.optional(),volume:text.optional(),issue:text.optional(),pages:text.optional(),url:http.optional(),doi:text.optional(),isbn:text.optional(),accessDate:z.iso.date().optional(),createdAt:timestamp,
});
const signature = z.strictObject({id,name:text,image:png,width:z.number().int().positive().max(8000),height:z.number().int().positive().max(8000),createdAt:timestamp,updatedAt:timestamp});
const letterFields = z.strictObject({
  kind:z.enum(['cover','offer']),fullName:text,email:text,phone:text,city:text,date:text,
  recipient:text,company:text,position:text,address:text,source:text,offerDate:text,startDate:text,salary:text,salaryCurrency:z.string().regex(/^[A-Z]{3}$/).optional(),reference:text,body:text,closing:text,
  language:z.enum(['id','en']),style:documentStyle.optional(),subject:text.optional(),attachments:text.optional(),signatureId:id.optional(),signatureImage:png.optional(),signatureName:text.optional(),
});
const letter = z.strictObject({id,title:text,fields:letterFields,createdAt:timestamp,updatedAt:timestamp});
const careerData = z.strictObject({cvs:z.array(cv),applications:z.array(application)});
const careerDataV3 = careerData.extend({letters:z.array(letter),signatures:z.array(signature),citations:z.array(citation)});
const envelope = {app:z.enum(['carkit','castud']),exportedAt:timestamp};
const backupV1 = z.strictObject({...envelope,schemaVersion:z.literal(1),data:careerData});
const backupV2 = z.strictObject({...envelope,schemaVersion:z.literal(2),data:careerData.extend({citations:z.array(citation)})});
const backupV3 = z.strictObject({...envelope,schemaVersion:z.literal(3),data:careerDataV3});
const backup = z.discriminatedUnion('schemaVersion',[backupV1,backupV2,backupV3]);
export type CV = z.infer<typeof cv>;
export type Application = z.infer<typeof application>;
export type Citation = z.infer<typeof citation>;
export type Signature = z.infer<typeof signature>;
export type Letter = z.infer<typeof letter>;
export type LetterFields = z.infer<typeof letterFields>;
export type Backup = z.infer<typeof backupV3>;
const allTables = (store: CarkitDB) => [store.cvs,store.applications,store.letters,store.signatures,store.citations];
export class CarkitDB extends Dexie {
  declare files: Table<{id:string;file:File},string>;
  declare cvs: Table<CV, string>;
  declare applications: Table<Application, string>;
  declare citations: Table<Citation, string>;
  declare letters: Table<Letter, string>;
  declare signatures: Table<Signature, string>;
  constructor(name = 'castud') {
    super(name);
    this.version(1).stores({cvs:'id, updatedAt', applications:'id, status, updatedAt, cvId'});
    this.version(2).stores({citations:'id, createdAt'});
    this.version(3).stores({letters:'id, updatedAt', signatures:'id, updatedAt'});
    this.version(4).stores({applications:'id, status, updatedAt, cvId, letterId'});
    this.version(5).stores({files:'id'});
  }
}
export const db = new CarkitDB();
export function validateBackup(input: unknown): Backup {
  const result = backup.safeParse(input);
  if (!result.success) throw new Error('Format atau versi cadangan tidak didukung.');
  const source = result.data;
  const empty = {cvs:[],applications:[],letters:[],signatures:[],citations:[]};
  const value: Backup = source.schemaVersion === 3 ? {...source,app:'carkit'} : {
    app:'carkit',schemaVersion:3,exportedAt:source.exportedAt,
    data:{...empty,cvs:source.data.cvs,applications:source.data.applications,citations:source.schemaVersion===2?source.data.citations:[]},
  };
  const groups = [value.data.cvs,value.data.applications,value.data.letters,value.data.signatures,value.data.citations];
  if (groups.some(group=>new Set(group.map(x=>x.id)).size!==group.length)) throw new Error('Cadangan memiliki ID duplikat.');
  const cvs = new Set(value.data.cvs.map(x=>x.id));
  if (value.data.applications.some(x=>x.cvId && !cvs.has(x.cvId))) throw new Error('Ada lamaran yang tertaut ke CV yang tidak tersedia.');
  const letters = new Set(value.data.letters.map(x=>x.id));
  if (value.data.applications.some(x=>x.letterId && !letters.has(x.letterId))) throw new Error('Ada lamaran yang tertaut ke surat yang tidak tersedia.');
  return value;
}
export function snapshot(store = db): Promise<Backup> {
  return store.transaction('r',allTables(store),async()=>({
    app:'carkit',schemaVersion:3,exportedAt:Date.now(),data:{
      cvs:await store.cvs.toArray(),applications:await store.applications.toArray(),letters:await store.letters.toArray(),
      signatures:await store.signatures.toArray(),citations:await store.citations.toArray(),
    },
  }));
}
async function replaceAll(store:CarkitDB,data:Backup['data']){
  await Promise.all(allTables(store).map(table=>table.clear()));
  await store.cvs.bulkAdd(data.cvs);await store.applications.bulkAdd(data.applications);
  await store.letters.bulkAdd(data.letters);await store.signatures.bulkAdd(data.signatures);await store.citations.bulkAdd(data.citations);
}
export async function restore(store: CarkitDB, input: unknown) {
  const {data}=validateBackup(input);
  await store.transaction('rw',allTables(store),()=>replaceAll(store,data));
}
export async function reset(store = db) {
  await store.transaction('rw',allTables(store),async()=>{await Promise.all(allTables(store).map(table=>table.clear()));});
}
export async function merge(store: CarkitDB, input: unknown) {
  const {data} = validateBackup(input);
  try {
    await store.transaction('rw',allTables(store),async()=>{
      await store.cvs.bulkAdd(data.cvs);await store.applications.bulkAdd(data.applications);
      await store.letters.bulkAdd(data.letters);await store.signatures.bulkAdd(data.signatures);await store.citations.bulkAdd(data.citations);
    });
  } catch (error) {
    if (error instanceof Dexie.BulkError && error.failures.some(failure=>failure.name === 'ConstraintError')) {
      throw new Error('Ada ID yang sudah tersimpan. Tidak ada data yang ditambahkan.');
    }
    throw error;
  }
}