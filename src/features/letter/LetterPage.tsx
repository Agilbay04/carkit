import { ConfirmDialog } from '../../ConfirmDialog';
import { PhoneField,CurrencyField,MoneyField } from '../../FormattedFields';
import { defaultCurrency } from '../../financial-format';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { liveQuery } from 'dexie';
import { db, type Letter, type LetterFields, type Signature } from '../../db';
import { useLanguage } from '../../language';
import { DocumentOptions, Field, fonts } from '../../DocumentStyle';
import { blankLetter, displayLetterDate, closing, contactLine, generateBody, greeting, letterDetails, letterParagraphs, letterTitle, recipientLines } from './letter';
import { exportLetterPdf, exportLetterWord } from './export';
import './letter.css';
import { localToday, validDate, validEmail, validMoney, validPastDate, validPhone } from '../../input-validation';
import { createAutosave } from '../cv/autosave';
import { formatCVUpdatedAt } from '../cv/cv-text';
import { Icon } from '../../toolkit';
import { DocumentLibrary } from '../../DocumentLibrary';
import '../cv/cv.css';

const en:Record<string,string>={
 'Buat surat':'Create letter','Membuat surat…':'Creating letter…','Dokumen Anda':'Your documents','Daftar surat gagal dimuat.':'Could not load letters.','Memuat dokumen…':'Loading documents…','Diperbarui':'Updated','Data disimpan di browser ini, bukan di akun.':'Data is saved in this browser, not in an account.','Kelola cadangan':'Manage backups','← Semua surat':'← All letters','Surat tidak ditemukan.':'Letter not found.',
 'ALAT KARIER / DOKUMEN':'CAREER TOOLS / DOCUMENTS','Surat Lamaran':'Cover Letters','Tulis surat lamaran atau konfirmasi penerimaan offering. Lihat hasilnya sebelum diunduh.':'Write a cover letter or an offer acceptance letter. Review it before downloading.',
 'Surat baru':'New letter','Draf surat':'Letter draft','Jenis surat':'Letter type','Surat lamaran kerja':'Cover letter','Penerimaan tawaran kerja':'Offer acceptance','Judul dokumen':'Document title',
 'Nama lengkap':'Full name','Email':'Email','Telepon':'Phone','Kota':'City','Tanggal surat':'Letter date','Penerima / HRD':'Recipient / HR','Perusahaan':'Company','Posisi':'Position','Alamat perusahaan':'Company address','Sumber lowongan':'Vacancy source',
 'Tanggal penawaran':'Offer date','Tanggal mulai kerja':'Start date','Kompensasi yang disepakati':'Agreed compensation','Nomor referensi':'Reference number','Isi surat':'Letter content','Gunakan draf isi':'Use suggested text','Penutup':'Closing',
 'Tanda tangan':'Signature','Tanpa tanda tangan':'No signature','Kelola tanda tangan':'Manage signatures','Simpan surat':'Save letter','Menyimpan…':'Saving…','Pratinjau A4':'A4 preview','Unduh PDF':'Download PDF','Unduh Word':'Download Word',
 'Surat tersimpan di browser ini.':'Letter saved in this browser.','Surat gagal disimpan. Periksa penyimpanan browser dan coba lagi.':'The letter could not be saved. Check browser storage and try again.','Ekspor gagal. Coba lagi.':'Export failed. Try again.',
 'Gunakan maksimal 20.000 karakter per kolom.':'Use at most 20,000 characters per field.',
 'Tanggal harus valid dan tidak boleh melebihi hari ini.':'Enter a valid date no later than today.',
 'Masukkan nominal kompensasi yang valid.':'Enter a valid compensation amount.',
 'Periksa format email.':'Check the email address format.',
 'Periksa nomor telepon (7–15 digit, boleh diawali +).':'Check the phone number (7–15 digits, may start with +).',
 'Perubahan disimpan otomatis.':'Changes are saved automatically.','Coba lagi':'Retry','Tetap di editor':'Stay in editor',
 'Tanggal mulai kerja tidak valid.':'Enter a valid start date.',
 'Tersimpan':'Saved','Disimpan otomatis':'Autosaved','Surat tersimpan':'Saved letters','Belum ada surat tersimpan.':'No saved letters yet.','Ubah':'Edit','Hapus':'Delete','Ya, hapus':'Yes, delete','Batal':'Cancel','Hapus surat ini?':'Delete this letter?',
 'Nama lengkap, perusahaan, dan posisi membantu membuat surat yang lebih jelas. Kosong boleh diisi nanti.':'Adding your name, company, and position makes the letter clearer. You can fill these in later.',
 'Ganti jenis surat akan menggunakan draf isi baru jika isi sebelumnya belum diubah.':'Changing the letter type replaces the suggested text if you have not edited it.','Surat lamaran untuk aplikasi pekerjaan':'Cover letter for a job application','Balasan bahwa kamu menerima offering kerja':'Reply accepting a job offer',
};
 function validation(fields:LetterFields,title:string,previous?:LetterFields){
  const dates=fields.kind==='offer'?(['date','offerDate'] as const):(['date'] as const);
  if(title.length>20000||Object.entries(fields).some(([key,value])=>key!=='signatureImage'&&typeof value==='string'&&value.length>20000))return 'Gunakan maksimal 20.000 karakter per kolom.';
  if(dates.some(key=>fields[key]&&!validPastDate(fields[key])&&(validDate(fields[key])||fields[key]!==previous?.[key])))return 'Tanggal harus valid dan tidak boleh melebihi hari ini.';
  if(fields.kind==='offer'&&fields.startDate&&!validDate(fields.startDate)&&fields.startDate!==previous?.startDate)return 'Tanggal mulai kerja tidak valid.';
  if(fields.kind==='offer'&&fields.salary&&!validMoney(fields.salary)&&fields.salary!==previous?.salary)return 'Masukkan nominal kompensasi yang valid.';
  if(fields.email.trim()&&!validEmail(fields.email))return 'Periksa format email.';
  if(fields.phone.trim()&&!validPhone(fields.phone))return 'Periksa nomor telepon (7–15 digit, boleh diawali +).';
  return undefined;
 }

const LETTER_LIST='/surat';
const letterPath=(id:string)=>`${LETTER_LIST}?id=${encodeURIComponent(id)}`;
function LetterLibrary(){
 const {lang}=useLanguage(),t=(text:string)=>lang==='en'?(en[text]??text):text;
 const navigate=useNavigate();
 const [records,setRecords]=useState<Letter[]>();
 const [failed,setFailed]=useState(false), [creating,setCreating]=useState(false), [createError,setCreateError]=useState(false), [retry,setRetry]=useState(0);
 useEffect(()=>{
  const sub=liveQuery(()=>db.letters.orderBy('updatedAt').reverse().toArray()).subscribe({next:setRecords,error:()=>setFailed(true)});
  return ()=>sub.unsubscribe();
 },[retry]);
 async function create(){
  setCreating(true);setCreateError(false);
  try{const id=crypto.randomUUID(),now=Date.now(),fields=blankLetter('cover',lang);await db.letters.add({id,title:letterTitle(fields),fields,createdAt:now,updatedAt:now});await navigate(letterPath(id));}
  catch{setCreateError(true);}finally{setCreating(false);}
 }
 return <div className="carkit-cv">
  <div className="carkit-cv-top"><div><p className="eyebrow">{t('ALAT KARIER / DOKUMEN')}</p><h1>{t('Surat Lamaran')}</h1><p>{t('Tulis surat lamaran atau konfirmasi penerimaan offering. Lihat hasilnya sebelum diunduh.')}</p></div><button type="button" className="button primary" disabled={creating} aria-busy={creating} onClick={()=>void create()}>{t(creating?'Membuat surat…':'Buat surat')}</button></div>
  {createError&&<p className="notice error" role="alert">{t('Surat gagal disimpan. Periksa penyimpanan browser dan coba lagi.')}</p>}
  <DocumentLibrary documents={records??[]} kind="letter" icon={null} formatDate={formatCVUpdatedAt}
   error={failed?<p className="carkit-cv-library-state" role="alert">{t('Daftar surat gagal dimuat.')}</p>:!records?<p className="carkit-cv-library-state" role="status">{t('Memuat dokumen…')}</p>:undefined}
   empty={<p>{t('Belum ada surat tersimpan.')}</p>}
   remove={ids=>db.transaction('rw',db.letters,db.applications,async()=>{await db.applications.where('letterId').anyOf(ids).modify(job=>{delete job.letterId;job.updatedAt=Date.now();});await db.letters.bulkDelete(ids);})}>
   {page=><ul>{page.map(record=><li key={record.id} data-selected={record.checked}>
    <label className="document-check document-row-check"><input type="checkbox" checked={record.checked} onChange={e=>record.toggle(e.target.checked)} aria-label={`${lang==='id'?'Pilih surat':'Select letter'}: ${record.title}`}/></label>
    <Link className="document-row-open" to={letterPath(record.id)}><span className="carkit-cv-file-mark"><Icon name="letter" size={16}/></span><span><strong>{record.title}</strong><small>{record.fields.kind==='cover'?t('Surat lamaran kerja'):t('Penerimaan tawaran kerja')} · {t('Diperbarui')} {formatCVUpdatedAt(record.updatedAt,lang)}</small></span><span aria-hidden="true">↗</span></Link>
    <button className="document-delete" type="button" aria-label={`${lang==='id'?'Hapus surat':'Delete letter'}: ${record.title}`} onClick={record.confirm}><Icon name="trash" size={18}/></button>
   </li>)}</ul>}
  </DocumentLibrary>
 </div>;
}
export default function LetterPage(){
 const [params]=useSearchParams();
 const id=params.get('id'),signature=params.get('signature');
 return id||signature?<LetterEditor key={id??signature}/>:<LetterLibrary/>;
}
function LetterEditor(){
 const {lang}=useLanguage();const t=(s:string)=>lang==='en'?(en[s]??s):s;
 const [fields,setFields]=useState<LetterFields>(()=>blankLetter('cover',lang));
 const [title,setTitle]=useState('');
 const [editingId,setEditingId]=useState<string>();
 const [records,setRecords]=useState<Letter[]>([]);
 const [signatures,setSignatures]=useState<Signature[]>([]);
 const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [deleting,setDeleting]=useState<string>();
 const [searchParams]=useSearchParams();
 const navigate=useNavigate();
 const [lookupFailed,setLookupFailed]=useState(false);
 const staged=useRef({fields,title});
 const identity=useRef<Pick<Letter,'id'|'createdAt'>>({id:crypto.randomUUID(),createdAt:Date.now()});
 const [autosave]=useState(()=>createAutosave<Letter>(async value=>{
  await db.transaction('rw',db.letters,db.applications,async()=>{
   const old=await db.letters.get(value.id);
   const problem=validation(value.fields,value.title,old?.fields);
   if(problem)throw new Error(problem);
   await db.letters.put(value);
   if(value.fields.kind!=='cover')await db.applications.where('letterId').equals(value.id).modify(job=>{delete job.letterId;job.updatedAt=value.updatedAt;});
  });
 }));
 const status=useSyncExternalStore(autosave.subscribe,autosave.getStatus);
 useLayoutEffect(()=>{
  if(staged.current.fields===fields&&staged.current.title===title)return;
  staged.current={fields,title};
  setEditingId(identity.current.id);
  autosave.stage({...identity.current,fields,title:title.trim()||letterTitle(fields),updatedAt:Date.now()});
 },[fields,title,autosave]);
 const blocker=useBlocker(({currentLocation,nextLocation})=>autosave.hasPending()&&(currentLocation.pathname!==nextLocation.pathname||currentLocation.search!==nextLocation.search));
 useEffect(()=>{
  if(blocker.state!=='blocked')return;
  let active=true;void autosave.flush().then(ok=>{if(active&&ok)blocker.proceed();});
  return ()=>{active=false;};
 },[autosave,blocker]);
 useEffect(()=>{
  const unload=(event:BeforeUnloadEvent)=>{if(autosave.hasPending()){event.preventDefault();event.returnValue=true;}};
  window.addEventListener('beforeunload',unload);
  return ()=>window.removeEventListener('beforeunload',unload);
 },[autosave]);
 const linkedId=searchParams.get('id');
 useEffect(()=>{
  if(!linkedId)return;
  let alive=true;
  void db.letters.get(linkedId).then(record=>{if(alive){if(record)edit(record);else setLookupFailed(true);}}).catch(()=>{if(alive)setLookupFailed(true);});
  return ()=>{alive=false;};
 },[linkedId]);
 useEffect(()=>{
  const sub=liveQuery(async()=>({letters:await db.letters.orderBy('updatedAt').reverse().toArray(),signatures:await db.signatures.orderBy('updatedAt').reverse().toArray()})).subscribe({next:data=>{setRecords(data.letters);setSignatures(data.signatures);},error:()=>setError(t('Surat gagal disimpan. Periksa penyimpanan browser dan coba lagi.'))});
  return ()=>sub.unsubscribe();
 },[]);
 const usedSignature=useRef<string>(undefined);
 useEffect(()=>{
  const id=searchParams.get('signature');
  const signature=signatures.find(item=>item.id===id);
  if(signature&&usedSignature.current!==signature.id){usedSignature.current=signature.id;setFields(current=>({...current,signatureId:signature.id,signatureImage:signature.image,signatureName:signature.name}));}
 },[searchParams,signatures]);
 function update<K extends keyof LetterFields>(key:K,value:LetterFields[K]){setFields(current=>({...current,[key]:value}));setError('');}


 function changeKind(kind:LetterFields['kind']){setFields(current=>{const base=generateBody(current);return {...current,kind,body:!current.body.trim()||current.body===base?generateBody({...current,kind}):current.body};});if(!title)setTitle('');}
 function useSuggestion(){setFields(current=>({...current,body:generateBody(current)}));}
 function edit(record:Letter){identity.current={id:record.id,createdAt:record.createdAt};staged.current={fields:record.fields,title:record.title};setEditingId(record.id);setFields(record.fields);setTitle(record.title);setError('');setPanel('edit');}
 async function remove(id:string){if(!await autosave.flush())return;setBusy(true);try{await db.transaction('rw',db.letters,db.applications,async()=>{await db.applications.where('letterId').equals(id).modify(job=>{delete job.letterId;job.updatedAt=Date.now();});await db.letters.delete(id);});if(editingId===id)await navigate(LETTER_LIST,{replace:true});setDeleting(undefined);}catch{setError(t('Surat gagal disimpan. Periksa penyimpanan browser dan coba lagi.'));}finally{setBusy(false);}}
 async function exportFile(format:'pdf'|'word'){if(!await autosave.flush())return;const problem=validation(fields,title,records.find(record=>record.id===editingId)?.fields);if(problem){setError(t(problem));return;}setBusy(true);setError('');try{const name=title.trim()||letterTitle(fields);if(format==='pdf')await exportLetterPdf(fields,name);else await exportLetterWord(fields,name);}catch{setError(t('Ekspor gagal. Coba lagi.'));}finally{setBusy(false);}}
 const [panel,setPanel]=useState<'edit'|'preview'>('edit');
 const examples:Partial<Record<keyof LetterFields,string>>={fullName:'Ayu Prameswari',email:'ayu@example.com',phone:'+62 812 3456 7890',city:'Jakarta',recipient:lang==='id'?'Tim Rekrutmen':'Hiring team',company:'PT Contoh',position:lang==='id'?'Analis Data':'Data Analyst',source:'Jobstreet',date:fields.language==='id'?'24 Desember 2026':'December 24, 2026'};
 const input=(key:keyof LetterFields,label:string,type='text')=>{
  const value=String(fields[key]??'');
  const legacy=!!value&&((type==='date'&&!validDate(value))||(type==='number'&&!validMoney(value)));
  const id=`letter-input-${key}`;
  return <Field key={key} id={id} label={t(label)} hint={legacy?`${lang==='en'?'Previous value':'Nilai lama'}: ${value}`:undefined}><input id={id} aria-describedby={legacy?`${id}-hint`:undefined} type={type} placeholder={type==='number'?'6000000':examples[key]} min={type==='date'?'0001-01-01':type==='number'?0:undefined} max={type==='date'&&key!=='startDate'?localToday():undefined} step={type==='number'?'0.01':undefined} inputMode={type==='number'?'decimal':type==='tel'?'tel':undefined} value={legacy?'':value} maxLength={20000} onChange={e=>update(key,e.target.value as never)}/>{legacy&&<button className="button" type="button" onClick={()=>update(key,'' as never)}>{lang==='en'?'Clear previous value':'Hapus nilai lama'}</button>}</Field>;
 };
 const previewTitle=title.trim()||letterTitle(fields);
 if(linkedId&&!editingId)return <div className="carkit-cv"><Link className="carkit-cv-back" to={LETTER_LIST}>{t('← Semua surat')}</Link><p role={lookupFailed?'alert':'status'}>{t(lookupFailed?'Surat tidak ditemukan.':'Memuat dokumen…')}</p></div>;
 return <div className="letter-page carkit-cv">
  <Link className="carkit-cv-back" to={LETTER_LIST}>{t('← Semua surat')}</Link>
  <div className="heading"><p className="eyebrow">{t('ALAT KARIER / DOKUMEN')}</p><h1>{t('Surat Lamaran')}</h1><p>{t('Tulis surat lamaran atau konfirmasi penerimaan offering. Lihat hasilnya sebelum diunduh.')}</p></div>
  {error&&<p className="notice error" role="alert">{error}</p>}
{status.kind==='error'&&<div className="notice error letter-save-error" role="alert">{en[status.message]?t(status.message):t('Surat gagal disimpan. Periksa penyimpanan browser dan coba lagi.')} <button className="button" onClick={()=>void autosave.flush()}>{t('Coba lagi')}</button>{blocker.state==='blocked'&&<button className="button" onClick={()=>{blocker.reset();setPanel('edit');}}>{t('Tetap di editor')}</button>}</div>}

  <div className="editor-mobile-switch" role="group" aria-label={t('Draf surat')}><button className="button" aria-pressed={panel==='edit'} onClick={()=>setPanel('edit')}>{lang==='en'?'Edit':'Edit'}</button><button className="button" aria-pressed={panel==='preview'} onClick={()=>setPanel('preview')}>{t('Pratinjau A4')}</button></div>
  <div className="letter-layout editor-workbench" data-panel={panel}>
   <section className="card letter-controls editor-stack editor-form-panel">
    <div className="letter-toolbar"><h2>{t('Draf surat')}</h2><span role="status"><span className="carkit-cv-status" data-status={status.kind}>{status.kind==='saving'?t('Menyimpan…'):status.kind==='saved'&&editingId?t('Tersimpan'):t('Disimpan otomatis')}</span></span></div>

    <div className="editor-grid"><Field id="letter-kind" label={t('Jenis surat')}><select id="letter-kind" value={fields.kind} onChange={e=>changeKind(e.target.value as LetterFields['kind'])}><option value="cover">{t('Surat lamaran kerja')}</option><option value="offer">{t('Penerimaan tawaran kerja')}</option></select></Field>
    <Field id="letter-language" label={lang==='en'?'Letter language':'Bahasa surat'} hint={lang==='en'?'Changes the greeting and suggested draft, not the text you entered.':'Mengubah salam dan saran draf, bukan teks yang sudah kamu tulis.'}><select id="letter-language" aria-describedby="letter-language-hint" value={fields.language} onChange={e=>update('language',e.target.value as LetterFields['language'])}><option value="id">Indonesia</option><option value="en">English</option></select></Field></div>
    <DocumentOptions kind="letter" value={fields.style} onChange={style=>update('style',style)}/>
    <Field label={t('Judul dokumen')}><input value={title} maxLength={20000} placeholder={letterTitle(fields)} onChange={e=>setTitle(e.target.value)}/></Field>
    <fieldset className="editor-group"><legend>{lang==='en'?'Sender':'Pengirim'}</legend><div className="editor-grid">{input('fullName','Nama lengkap')}{input('email','Email','email')}<PhoneField label={t('Telepon')} value={fields.phone} onChange={value=>update('phone',value)}/>{input('city','Kota')}{input('date','Tanggal surat','date')}</div></fieldset>
    <fieldset className="editor-group"><legend>{lang==='en'?'Recipient and position':'Penerima dan posisi'}</legend><div className="editor-grid">{input('recipient','Penerima / HRD')}{input('company','Perusahaan')}{input('position','Posisi')}{input('address','Alamat perusahaan')}{fields.kind==='cover'?input('source','Sumber lowongan'):<>{input('offerDate','Tanggal penawaran','date')}{input('startDate','Tanggal mulai kerja','date')}<MoneyField label={t('Kompensasi yang disepakati')} value={validMoney(fields.salary)?fields.salary:''} onChange={value=>{update('salary',value);if(!fields.salaryCurrency)update('salaryCurrency',defaultCurrency);}}/>{fields.salary&&!validMoney(fields.salary)&&<p className="editor-hint">{lang==='en'?'Previous amount:':'Nominal lama:'} {fields.salary}</p>}<CurrencyField value={fields.salaryCurrency} onChange={value=>update('salaryCurrency',value)}/>{input('reference','Nomor referensi')}</>}{input('subject',lang==='en'?'Subject':'Perihal')}{input('attachments',lang==='en'?'Attachments':'Lampiran')}</div></fieldset>
    <Field id="letter-body" label={t('Isi surat')}><textarea id="letter-body" maxLength={20000} rows={9} placeholder={lang==='en'?'Introduce yourself and explain why you are applying.':'Perkenalkan diri dan jelaskan alasan melamar.'} value={fields.body} onChange={e=>update('body',e.target.value)}/></Field><div className="actions"><button className="button" type="button" onClick={useSuggestion}>{t('Gunakan draf isi')}</button></div>
    <Field label={t('Penutup')}><input value={fields.closing} maxLength={20000} placeholder={closing(fields)} onChange={e=>update('closing',e.target.value)}/></Field>
    <Field id="letter-signature" label={t('Tanda tangan')}><select id="letter-signature" value={fields.signatureId??''} onChange={e=>{const signature=signatures.find(x=>x.id===e.target.value);setFields(current=>({...current,signatureId:signature?.id,signatureImage:signature?.image,signatureName:signature?.name}));}}><option value="">{t('Tanpa tanda tangan')}</option>{signatures.map(signature=><option key={signature.id} value={signature.id}>{signature.name}</option>)}</select></Field>
    <Link className="text-action" to="/sign">{t('Kelola tanda tangan')} →</Link>
    {editingId&&<div className="actions"><button className="button danger" type="button" onClick={()=>setDeleting(editingId)}>{t('Hapus')}</button>{deleting===editingId&&<ConfirmDialog title={t('Hapus surat ini?')} cancel={()=>setDeleting(undefined)} busy={busy} actions={<><button className="button danger" type="button" disabled={busy} onClick={()=>void remove(editingId)}>{t('Ya, hapus')}</button><button className="button" type="button" onClick={()=>setDeleting(undefined)}>{t('Batal')}</button></>}><p>{lang==='en'?'The letter will be permanently deleted.':'Surat akan dihapus permanen.'}</p>{error&&<p role="alert">{error}</p>}</ConfirmDialog>}</div>}

    <p className="letter-help">{t('Nama lengkap, perusahaan, dan posisi membantu membuat surat yang lebih jelas. Kosong boleh diisi nanti.')}</p>
   </section>
   <section className="card letter-preview-panel editor-preview-panel">
    <div className="letter-toolbar"><h2>{t('Pratinjau A4')}</h2><div className="actions"><button className="button" type="button" disabled={busy} onClick={()=>void exportFile('word')}>{t('Unduh Word')}</button><button className="button primary" type="button" disabled={busy} onClick={()=>void exportFile('pdf')}>{t('Unduh PDF')}</button></div></div>
    <article className="letter-paper" data-document-theme={fields.style?.theme??'classic'} style={{fontFamily:fonts[fields.style?.font??'serif'].css}} aria-label={previewTitle}>
     <header><strong>{fields.fullName||t('Nama lengkap')}</strong>{contactLine(fields)&&<span>{contactLine(fields)}</span>}</header>
     {(fields.city||fields.date)&&<p className="letter-date">{[fields.city,displayLetterDate(fields.date,fields.language)].filter(Boolean).join(', ')}</p>}
     {recipientLines(fields).length>0&&<p>{recipientLines(fields).map((line,i)=><span key={i}>{line}<br/></span>)}</p>}
     {letterDetails(fields).map(({text,bold})=><p key={text}>{bold?<strong>{text}</strong>:text}</p>)}
     <p>{greeting(fields)}</p>{letterParagraphs(fields).map((paragraph,i)=><p key={i}>{paragraph}</p>)}
     <p className="letter-closing">{closing(fields)}</p>
     {fields.signatureImage&&<img className="letter-signature" src={fields.signatureImage} alt={fields.signatureName??t('Tanda tangan')}/>}
     <p>{fields.fullName}</p>
    </article>
   </section>
  </div>

 </div>;
}