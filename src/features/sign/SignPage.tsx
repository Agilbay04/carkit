import {OptionPicker} from '../../OptionPicker';
import { ConfirmDialog } from '../../ConfirmDialog';
import { Icon } from '../../toolkit';
import { useEffect, useRef, useState } from 'react';
import { DocumentLibrary } from '../../DocumentLibrary';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { liveQuery } from 'dexie';
import { db, type Signature } from '../../db';
import { useLanguage } from '../../language';

import { inkBounds } from './signature';
import { Field, FileDrop } from '../../DocumentStyle';
import { lazy, Suspense } from 'react';
const PdfPlacement = lazy(()=>import('./PdfPlacement'));
import './sign.css';

const en:Record<string,string>={
 'ALAT KARIER / TANDA TANGAN':'CAREER TOOLS / SIGNATURE','Sign':'Signature','Gambar atau unggah tanda tangan visual. Simpan untuk dipakai di surat atau dokumen offering.':'Draw or upload a visual signature. Save it for letters or offering documents.',
 'Tanda tangan visual, bukan sertifikat digital. Dokumen hasil bisa disalin atau diubah.':'This is a visual signature, not a digital certificate. The resulting document can still be copied or edited.',
 'Buat tanda tangan':'Create signature','Nama tanda tangan':'Signature name','Contoh: Tanda tangan Ayu':'Example: Ayu’s signature','Gambar di sini':'Draw here','Hapus goresan':'Clear drawing','Tulis nama':'Type name','Unggah gambar tanda tangan':'Upload signature image','PNG atau JPG · latar transparan disarankan.':'PNG or JPG · transparent background recommended.',
 'Simpan tanda tangan':'Save signature','Ekspor PNG':'Export PNG','Belum ada goresan. Gambar atau tulis nama terlebih dahulu.':'No strokes yet. Draw or type your name first.','Tanda tangan tersimpan di browser ini.':'Signature saved in this browser.','Tanda tangan gagal disimpan.':'The signature could not be saved.',
 'Tanda tangan tersimpan':'Saved signatures','Belum ada tanda tangan tersimpan.':'No saved signatures yet.','Pakai di Surat Lamaran':'Use in Cover Letters','Hapus':'Delete','Hapus tanda tangan ini?':'Delete this signature?','Ya, hapus':'Yes, delete','Batal':'Cancel',
 'Tempelkan ke PDF':'Place in a PDF','Pilih PDF offering atau dokumen lain':'Choose an offering PDF or another document','PDF diproses di perangkat ini, tanpa unggah.':'The PDF is processed on this device, without uploading.',
 'Tanda tangan':'Signature','Pilih tanda tangan':'Choose signature','Halaman':'Page','Posisi':'Position','Kiri bawah':'Bottom left','Tengah bawah':'Bottom center','Kanan bawah':'Bottom right','Lebar (mm)':'Width (mm)','Jarak dari bawah (pt)':'Distance from bottom (pt)','Unduh PDF bertanda tangan':'Download signed PDF','Memproses…':'Processing…',
 'PDF berhasil dibuat.':'The PDF is ready to download.','PDF tidak bisa dibuka. Gunakan PDF yang tidak terkunci.':'This PDF could not be opened. Use an unlocked PDF.','Nomor halaman tidak tersedia.':'That page number is not available.',
 'Gambar tanda tangan tidak dapat dibuka. Gunakan PNG atau JPG yang valid.':'The signature image could not be opened. Use a valid PNG or JPG image.','Hapus latar putih':'Remove white background','Gunakan tanda tangan ini di surat lamaran atau dokumen offering yang sudah diterima.':'Use this signature in cover letters or accepted offering documents.',
};
type Point={x:number;y:number};type Stroke=Point[];
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function SignPage(){
 const {lang}=useLanguage();const t=(s:string)=>lang==='en'?(en[s]??s):s;
 const canvas=useRef<HTMLCanvasElement>(null);const [strokes,setStrokes]=useState<Stroke[]>([]);const drawing=useRef(false);
 const [name,setName]=useState('');const [typed,setTyped]=useState('');const [signatures,setSignatures]=useState<Signature[]>([]);
 const [previewId,setPreviewId]=useState<string>();
 const [selected,setSelected]=useState('');const [message,setMessage]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const [pdfFile,setPdfFile]=useState<File>();const [pdfPages,setPdfPages]=useState(0);const [page,setPage]=useState(1);const [removeWhite,setRemoveWhite]=useState(true);
 const [version,setVersion]=useState(0);
 const opening=useRef(0);
 const previewSignature=signatures.find(item=>item.id===previewId);
 const selectedSignature=signatures.find(x=>x.id===selected);
 const navigate=useNavigate();
 useEffect(()=>{const sub=liveQuery(()=>db.signatures.orderBy('updatedAt').reverse().toArray()).subscribe({next:setSignatures,error:()=>setError(t('Tanda tangan gagal disimpan.'))});return ()=>sub.unsubscribe();},[]);
 function context(){return canvas.current?.getContext('2d');}
 function redraw(list:Stroke[]=strokes){const ctx=context();if(!ctx||!canvas.current)return;ctx.clearRect(0,0,canvas.current.width,canvas.current.height);ctx.strokeStyle='#183b2b';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';for(const stroke of list){if(!stroke.length)continue;ctx.beginPath();ctx.moveTo(stroke[0]!.x,stroke[0]!.y);for(const point of stroke.slice(1))ctx.lineTo(point.x,point.y);ctx.stroke();}}
 function point(event:ReactPointerEvent<HTMLCanvasElement>):Point{const target=event.currentTarget as HTMLCanvasElement;const rect=target.getBoundingClientRect();return {x:(event.clientX-rect.left)*target.width/rect.width,y:(event.clientY-rect.top)*target.height/rect.height};}
 function pointerDown(event:ReactPointerEvent<HTMLCanvasElement>){event.preventDefault();(event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);drawing.current=true;const next=[...strokes,[point(event)]];setStrokes(next);redraw(next);}
 function pointerMove(event:ReactPointerEvent<HTMLCanvasElement>){if(!drawing.current)return;const next=strokes.map((stroke,i)=>i===strokes.length-1?[...stroke,point(event)]:stroke);setStrokes(next);redraw(next);}
 function pointerUp(){drawing.current=false;}
 function clear(){setStrokes([]);const ctx=context();if(ctx&&canvas.current)ctx.clearRect(0,0,canvas.current.width,canvas.current.height);setError('');}
 function typeName(){if(!typed.trim()){setError(t('Belum ada goresan. Gambar atau tulis nama terlebih dahulu.'));return;}const ctx=context();if(!ctx||!canvas.current)return;ctx.clearRect(0,0,canvas.current.width,canvas.current.height);ctx.fillStyle='#183b2b';ctx.font="italic 96px 'Brush Script MT','Segoe Script',cursive";ctx.textBaseline='middle';ctx.fillText(typed.trim(),55,canvas.current.height/2);setStrokes([]);}
 async function uploadSignature(file?:File){if(!file)return;setError('');try{const bitmap=await createImageBitmap(file);const ctx=context();if(!ctx||!canvas.current)return;ctx.clearRect(0,0,canvas.current.width,canvas.current.height);const scale=Math.min((canvas.current.width-80)/bitmap.width,(canvas.current.height-60)/bitmap.height,1);const w=bitmap.width*scale,h=bitmap.height*scale;ctx.drawImage(bitmap,(canvas.current.width-w)/2,(canvas.current.height-h)/2,w,h);bitmap.close();setStrokes([]);}catch{setError(t('Gambar tanda tangan tidak dapat dibuka. Gunakan PNG atau JPG yang valid.'));}}
 function croppedPng(){if(!canvas.current)return null;const ctx=context();if(!ctx)return null;const image=ctx.getImageData(0,0,canvas.current.width,canvas.current.height);if(removeWhite){for(let i=0;i<image.data.length;i+=4){if(image.data[i]!>244&&image.data[i+1]!>244&&image.data[i+2]!>244)image.data[i+3]=0;}ctx.putImageData(image,0,0);}const bounds=inkBounds(image.data,canvas.current.width,canvas.current.height);if(!bounds)return null;const pad=14,x=Math.max(0,bounds.x-pad),y=Math.max(0,bounds.y-pad),w=Math.min(canvas.current.width-x,bounds.width+pad*2),h=Math.min(canvas.current.height-y,bounds.height+pad*2);const out=document.createElement('canvas');out.width=w;out.height=h;out.getContext('2d')!.drawImage(canvas.current,x,y,w,h,0,0,w,h);return {image:out.toDataURL('image/png'),width:w,height:h};}
 function exportPng(){const data=croppedPng();if(!data){setError(t('Belum ada goresan. Gambar atau tulis nama terlebih dahulu.'));return;}download(awaitBlob(data.image),'tanda-tangan.png');}
 function awaitBlob(data:string){const bytes=Uint8Array.from(atob(data.slice(data.indexOf(',')+1)),c=>c.charCodeAt(0));return new Blob([bytes],{type:'image/png'});}
 async function save(){const data=croppedPng();if(!data){setError(t('Belum ada goresan. Gambar atau tulis nama terlebih dahulu.'));return;}setBusy(true);setError('');try{const now=Date.now(),signature:Signature={id:crypto.randomUUID(),name:name.trim()||t('Tanda tangan'),image:data.image,width:data.width,height:data.height,createdAt:now,updatedAt:now};await db.signatures.add(signature);setName('');setMessage(t('Tanda tangan tersimpan di browser ini.'));}catch{setError(t('Tanda tangan gagal disimpan.'));}finally{setBusy(false);}}
 function useInLetter(id:string){navigate(`/surat?signature=${encodeURIComponent(id)}`);}
 async function choosePdf(file?:File){if(!file||busy)return;const request=++opening.current;setError('');setPdfFile(undefined);try{if(file.size>40*1024*1024)throw new Error('size');const {openPdf}=await import('../pdf/pdfCore');const doc=await openPdf(file);if(request!==opening.current)return;if(!doc.getPageCount())throw new Error('empty');setVersion(v=>v+1);setPdfFile(file);setPdfPages(doc.getPageCount());setPage(1);}catch(e){if(request!==opening.current)return;setPdfPages(0);setError(e instanceof Error&&e.message==='size'?(lang==='en'?'Maximum PDF size is 40 MB.':'Ukuran PDF maksimal 40 MB.'):t('PDF tidak bisa dibuka. Gunakan PDF yang tidak terkunci.'));}}
 return <div className="sign-page">
  <div className="heading"><p className="eyebrow">{t('ALAT KARIER / TANDA TANGAN')}</p><h1>{t('Sign')}</h1><p>{t('Gambar atau unggah tanda tangan visual. Simpan untuk dipakai di surat atau dokumen offering.')}</p></div>
  <p className="notice sign-warning">{t('Tanda tangan visual, bukan sertifikat digital. Dokumen hasil bisa disalin atau diubah.')}</p>
  {message&&<p className="notice" role="status">{message}</p>}{error&&<p className="notice error" role="alert">{error}</p>}
  <div className="sign-layout">
   <section className="card sign-builder editor-stack"><h2>{t('Buat tanda tangan')}</h2>
    <Field label={t('Nama tanda tangan')}><input value={name} maxLength={200} placeholder={t('Contoh: Tanda tangan Ayu')} onChange={e=>setName(e.target.value)}/></Field>
    <div className="sign-type"><Field label={t('Tulis nama')}><input value={typed} maxLength={200} placeholder="Ayu Prameswari" onChange={e=>setTyped(e.target.value)}/></Field><button className="button" type="button" onClick={typeName}>{t('Tulis nama')}</button></div>
    <canvas ref={canvas} width={900} height={320} aria-label={t('Gambar di sini')} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}/><p className="sign-help">{t('Gambar di sini')}</p>
    <div className="actions"><button className="button" type="button" onClick={clear}>{t('Hapus goresan')}</button><button className="button" type="button" onClick={exportPng}>{t('Ekspor PNG')}</button></div>
    <label className="sign-upload button">{t('Unggah gambar tanda tangan')}<input type="file" accept="image/png,image/jpeg" aria-label={t('Unggah gambar tanda tangan')} onChange={e=>void uploadSignature(e.currentTarget.files?.[0])}/></label>
    <label className="sign-check"><input type="checkbox" checked={removeWhite} onChange={e=>setRemoveWhite(e.target.checked)}/>{t('Hapus latar putih')}</label>
    <button className="button primary" type="button" disabled={busy} onClick={()=>void save()}>{t('Simpan tanda tangan')}</button>
   </section>
   <section className="card sign-library"><div className="sign-library-scroll"><h2>{t('Tanda tangan tersimpan')}</h2><p>{t('Gunakan tanda tangan ini di surat lamaran atau dokumen offering yang sudah diterima.')}</p>
    <DocumentLibrary documents={signatures.map(signature=>({...signature,title:signature.name}))} kind="signature" icon={null} formatDate={()=>''} empty={<p>{t('Belum ada tanda tangan tersimpan.')}</p>} remove={ids=>db.signatures.bulkDelete(ids)}>
    {page=><ul>{page.map(signature=><li key={signature.id}><div className="signature-row-meta"><button type="button" className="signature-preview-button" aria-label={`${lang==='en'?'Preview':'Lihat pratinjau'} ${signature.name}`} title={lang==='en'?'Enlarge signature':'Perbesar tanda tangan'} onClick={()=>setPreviewId(signature.id)}><img src={signature.image} alt=""/></button><strong>{signature.name}</strong></div><div className="signature-actions"><button className="button icon-button" title={t('Pakai di Surat Lamaran')} aria-label={t('Pakai di Surat Lamaran')} onClick={()=>useInLetter(signature.id)}><Icon name="letter" size={18}/></button><button className="button icon-button" title={t('Ekspor PNG')} aria-label={t('Ekspor PNG')} onClick={()=>download(awaitBlob(signature.image),`${signature.name.replace(/\s+/g,'-')}.png`)}><Icon name="download" size={18}/></button><button className="button icon-button danger" title={t('Hapus')} aria-label={t('Hapus')} onClick={signature.confirm}><Icon name="trash" size={18}/></button></div></li>)}</ul>}
    </DocumentLibrary></div>
    {previewSignature&&<ConfirmDialog title={previewSignature.name} cancel={()=>setPreviewId(undefined)} actions={<button type="button" className="button" onClick={()=>setPreviewId(undefined)}>{lang==='en'?'Close':'Tutup'}</button>}><img className="signature-enlarged" src={previewSignature.image} alt={previewSignature.name}/></ConfirmDialog>}
   </section>
  </div>
  <section className="card sign-pdf editor-stack"><h2>{t('Tempelkan ke PDF')}</h2><p>{t('PDF diproses di perangkat ini, tanpa unggah.')}</p>
   <FileDrop label={t('Pilih PDF offering atau dokumen lain')} accept="application/pdf,.pdf" onFile={choosePdf}/>
   {pdfFile&&<p className="sign-help">{pdfFile.name} · {pdfPages} {lang==='en'?'pages':'halaman'}</p>}
   <div className="sign-pdf-fields editor-grid">
    <OptionPicker id="pdf-signature" label={t('Tanda tangan')} title={t('Pilih tanda tangan')} value={selected} onChange={setSelected} cancelLabel={t('Batal')} options={[{value:'',label:t('Pilih tanda tangan')},...signatures.map(signature=>({value:signature.id,label:signature.name}))]}/>
    <OptionPicker id="sign-page" label={t('Halaman')} title={lang==='en'?'Choose a page':'Pilih halaman'} value={String(page)} disabled={!pdfFile} onChange={value=>setPage(Number(value))} cancelLabel={t('Batal')} options={Array.from({length:pdfPages||1},(_,i)=>({value:String(i+1),label:String(i+1)}))}/>
   </div>
   {pdfFile&&<Suspense fallback={<p role="status">{t('Memproses…')}</p>}><PdfPlacement key={version} file={pdfFile} page={page} signature={selectedSignature} download={download}/></Suspense>}
  </section>
 </div>;
}