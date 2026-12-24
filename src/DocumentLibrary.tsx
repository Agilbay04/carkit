import { ConfirmDialog } from './ConfirmDialog';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useLanguage } from './language';
import './document-library.css';

type Document = { id:string; updatedAt:number; title?:string };
const sizes=[10,25,50,100];
type Listed<T>=T & {selected:boolean;checked:boolean;toggle:(checked:boolean)=>void;confirm:()=>void};
export function DocumentLibrary<T extends Document>({documents,kind,icon,formatDate,empty,error,children,remove}: {
  documents:T[];kind:'cv'|'letter'|'signature';icon:ReactNode;formatDate:(time:number,lang:'id'|'en')=>string;
  empty:ReactNode;error?:ReactNode;children:(page:Listed<T>[])=>ReactNode;remove:(ids:string[])=>Promise<void>;
}){
 const {lang}=useLanguage(),en=lang==='en',uid=useId();
 const [pageSize,setSize]=useState(10),[query,setQuery]=useState(''),[index,setIndex]=useState(0),[selected,setSelected]=useState<string[]>([]),[confirm,setConfirm]=useState<string[]>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const signature=kind==='signature',size=signature?5:pageSize;
 const filtered=signature?documents.filter(doc=>doc.title?.toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang))):documents;
 const count=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(index,count-1);
 const first=current*size,page=filtered.slice(first,first+size);
 const available=new Set(documents.map(doc=>doc.id)), chosen=selected.filter(id=>available.has(id));
 const allChecked=page.length>0&&page.every(doc=>chosen.includes(doc.id));
 useEffect(()=>{
  const set=new Set(documents.map(doc=>doc.id));setSelected(old=>old.some(id=>!set.has(id))?old.filter(id=>set.has(id)):old);
  setConfirm(old=>old?.filter(id=>set.has(id)));
 },[documents]);
 function toggle(ids:string[],checked:boolean){setSelected(old=>checked?[...new Set([...old,...ids])]:old.filter(id=>!ids.includes(id)));setConfirm(undefined);setFailed(false);}
 async function destroy(ids:string[]){
  setBusy(true);setFailed(false);
  try{await remove(ids);setSelected(old=>old.filter(id=>!ids.includes(id)));setConfirm(undefined);}
  catch{setFailed(true);}finally{setBusy(false);}
 }
 const visiblePages=Array.from({length:count},(_,i)=>i).filter(i=>i===0||i===count-1||Math.abs(i-current)<=1);
 return <>
  <section className="carkit-cv-library document-library" data-kind={kind} aria-labelledby={`${uid}-heading`}>
   <header><h2 id={`${uid}-heading`}>{en?'Your documents':'Dokumen Anda'}</h2><span className="chip">{documents.length} {kind==='cv'?'CV':kind==='signature'?(en?'signatures':'tanda tangan'):en?'letters':'surat'}</span></header>
   {error??(documents.length===0?<div className="carkit-cv-library-state">{empty}</div>:<>
    <div className="document-library-toolbar">
     {signature&&<input type="search" aria-label={en?'Search signatures by name':'Cari tanda tangan berdasarkan nama'} placeholder={en?'Search by name':'Cari berdasarkan nama'} value={query} onChange={e=>{setQuery(e.target.value);setIndex(0);}}/>}
     {kind!=='signature'&&<label className="document-check"><input type="checkbox" aria-label={en?'Select this page':'Pilih semua di halaman ini'} checked={allChecked} ref={el=>{if(el)el.indeterminate=!allChecked&&page.some(doc=>chosen.includes(doc.id));}} disabled={busy} onChange={e=>toggle(page.map(doc=>doc.id),e.target.checked)}/>{en?'Select page':'Pilih halaman ini'}</label>}
     {chosen.length>0&&<button type="button" className="button danger" disabled={busy} onClick={()=>{setConfirm(chosen);setFailed(false);}}>{en?`Delete selected (${chosen.length})`:`Hapus terpilih (${chosen.length})`}</button>}
     {!signature&&<label className="document-page-size" htmlFor={`${uid}-size`}>{en?'Per page':'Per halaman'}<select id={`${uid}-size`} value={size} disabled={busy} onChange={e=>{setSize(Number(e.target.value));setIndex(0);setConfirm(undefined);}}>{sizes.map(n=><option key={n} value={n}>{n}</option>)}</select></label>}
    </div>
    {confirm&&confirm.length>0&&<ConfirmDialog title={en?'Confirm deletion':'Konfirmasi hapus'} busy={busy} cancel={()=>{setConfirm(undefined);setFailed(false);}} actions={<>
     <button className="button danger" type="button" disabled={busy} onClick={()=>void destroy(confirm)}>{busy?(en?'Deleting…':'Menghapus…'):(en?'Yes, delete':'Ya, hapus')}</button><button className="button" type="button" disabled={busy} onClick={()=>{setConfirm(undefined);setFailed(false);}}>{en?'Cancel':'Batal'}</button></>}><p>{signature?(en?'Delete this saved signature?':'Hapus tanda tangan tersimpan ini?'):en?`Delete ${confirm.length} selected documents?`:`Hapus ${confirm.length} dokumen terpilih?`}</p><p>{en?'This cannot be undone.':'Tindakan ini tidak bisa dibatalkan.'}</p>{failed&&<p role="alert">{en?'Could not delete. Try again.':'Gagal menghapus. Coba lagi.'}</p>}</ConfirmDialog>}
    {failed&&!confirm&&<p className="notice error" role="alert">{en?'Documents could not be deleted. Please try again.':'Dokumen gagal dihapus. Coba lagi.'}</p>}
    {!page.length&&<p className="carkit-cv-library-state">{en?'No matching signatures.':'Tidak ada tanda tangan yang cocok.'}</p>}
    {children(page.map(doc=>({...doc,selected:chosen.includes(doc.id),checked:selected.includes(doc.id),toggle:(checked:boolean)=>toggle([doc.id],checked),confirm:()=>setConfirm([doc.id])})))}
    {page.length>0&&<footer className="document-pagination">
     <p role="status">{en?`${first+1}–${first+page.length} of ${filtered.length}`:`${first+1}–${first+page.length} dari ${filtered.length}`}</p>
     <nav aria-label={en?'Document pages':'Halaman dokumen'}>
      <button className="button" type="button" disabled={busy||current===0} aria-label={en?'Previous':'Sebelumnya'} onClick={()=>setIndex(current-1)}><span className="page-direction-text">{en?'Previous':'Sebelumnya'}</span><span className="page-direction-icon" aria-hidden="true">←</span></button>
      {visiblePages.map((n,i)=><span key={n}>{i>0&&n-visiblePages[i-1]>1&&<span className="document-ellipsis" aria-hidden="true">…</span>}<button className="button" type="button" aria-label={`${en?'Page':'Halaman'} ${n+1}`} aria-current={n===current?'page':undefined} disabled={busy} onClick={()=>setIndex(n)}>{n+1}</button></span>)}
      <button className="button" type="button" disabled={busy||current===count-1} aria-label={en?'Next':'Berikutnya'} onClick={()=>setIndex(current+1)}><span className="page-direction-text">{en?'Next':'Berikutnya'}</span><span className="page-direction-icon" aria-hidden="true">→</span></button>
     </nav>
    </footer>}
   </>)}
  </section>
  {kind!=='signature'&&documents.length>0&&<p className="carkit-cv-local">{en?'Data is saved in this browser, not in an account.':'Data disimpan di browser ini, bukan di akun.'} <a href="#/data">{en?'Manage backups':'Kelola cadangan'}</a></p>}
 </>;
}