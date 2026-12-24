import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { useLanguage } from '../../language';
import { FileDrop, Field } from '../../DocumentStyle';
import { startPdfJob } from './pdfClient';
import { validateFiles, LIMITS, type PdfJob, type PdfOutput, type Preset } from './pdfPolicy';
import { PRESETS } from './pdfRasterPolicy';
import { pdfMessageText } from './pdfMessages';
import PdfThumbnails,{PdfPreviewDocument,PdfThumbnail} from './PdfThumbnails';
import { Icon } from '../../toolkit';
import './pdf.css';

type Mode='merge'|'extract'|'split'|'compress';
type Entry={id:string;file:File;pages:number};
type Page={id:string;number:number};
const labels:Record<string,string>={'Gabung PDF':'Merge PDF','Ekstrak / urutkan':'Extract / reorder','Pisah PDF':'Split PDF','Kompresi raster':'Raster compression','Seret PDF ke sini atau klik untuk memilih':'Drop PDFs here or click to choose','Tambah PDF':'Add PDFs','Tambah file':'Add files','Urutan hasil':'Output order','Pratinjau PDF':'PDF preview','Pilih halaman untuk diekstrak':'Choose pages to extract','Pilih kelompok halaman untuk setiap bagian. Halaman boleh digunakan di beberapa bagian.':'Choose page groups for each part. A page may appear in several parts.','Bagian':'Part','Tambah bagian':'Add part','Hapus bagian':'Remove part','Ekstrak halaman terpilih':'Extract selected pages','Gabungkan PDF':'Merge PDFs','Pisahkan PDF':'Split PDFs','PDF asli':'Original PDF','Hasil kompresi':'Compression result','Memproses…':'Processing…','Batal':'Cancel','Unduh PDF':'Download PDF','Membuat hasil kompresi otomatis…':'Building compressed preview…','Tampilan hasil diperbarui otomatis.':'The result updates automatically.','Geser kartu untuk mengubah urutan. Bisa juga gunakan tombol panah.':'Drag cards to reorder, or use the arrow buttons.','Belum ada file dipilih':'No files selected','Klik atau seret file PDF':'Click or drop PDF files','Maksimal 12 PDF · 25 MiB per file · 50 MiB total':'Up to 12 PDFs · 25 MiB each · 50 MiB total','Maksimal 1 PDF · 25 MiB':'Up to 1 PDF · 25 MiB','File diproses di browser, tanpa unggah.':'Files are processed in your browser, without uploads.','Pilih halaman':'Choose pages','Hasil siap diunduh.':'Your file is ready to download.','Pratinjau dan hasil':'Preview and result'};
const byte=(n:number)=>n>=1048576?`${(n/1048576).toFixed(2)} MiB`:`${Math.max(1,Math.round(n/1024))} KB`;
const options:Record<Mode,string>={merge:'Gabung PDF',extract:'Ekstrak / urutkan',split:'Pisah PDF',compress:'Kompresi raster'};
export default function PdfPage(){
 const {lang}=useLanguage(),en=lang==='en',t=(s:string)=>en?(labels[s]??s):s,uid=useId();
 const [mode,setMode]=useState<Mode>('merge'),[entries,setEntries]=useState<Entry[]>([]),[pages,setPages]=useState<Page[]>([]),[selected,setSelected]=useState<string[]>([]),[groups,setGroups]=useState<number[][]>([[]]),[activeGroup,setActiveGroup]=useState(0),[preset,setPreset]=useState<Preset>('balanced');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[outputs,setOutputs]=useState<PdfOutput[]>([]),[sourcePreview,setSourcePreview]=useState<Blob>(),[resultPreview,setResultPreview]=useState<Blob>(),[comparePage,setComparePage]=useState(1);
 const originalUrl=useObjectUrl(sourcePreview),compressedUrl=useObjectUrl(resultPreview);
 const comparisonFile=useMemo(()=>mode==='compress'&&outputs[0]?new File([outputs[0].bytes],outputs[0].name,{type:'application/pdf'}):undefined,[mode,outputs]);
 const task=useRef<ReturnType<typeof startPdfJob>|null>(null),operation=useRef(0),idCounter=useRef(0),compressKey=useRef(''),compressTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const entry=entries[0],file=entry?.file;
 const jobLabel=mode==='merge'?'Gabungkan PDF':mode==='extract'?'Ekstrak halaman terpilih':mode==='split'?'Pisahkan PDF':'Kompresi raster';
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:6}}));
 const chosenPages=pages.filter(page=>selected.includes(page.id)).map(page=>page.number);
 const canRun=mode==='merge'?entries.length>=2:mode==='extract'?chosenPages.length>0:mode==='split'?groups.length>0&&groups.every(group=>group.length>0):!!entry;
 useEffect(()=>()=>{operation.current++;task.current?.cancel();clearTimeout(compressTimer.current);},[]);
 function stop(){operation.current++;task.current?.cancel();task.current=null;clearTimeout(compressTimer.current);setBusy(false);setProgress('');}
 function clearResult(){setOutputs([]);setResultPreview(undefined);setSourcePreview(undefined);compressKey.current='';}
 function changed(){stop();clearResult();setError('');}
 async function process(job:PdfJob){
  const request=++operation.current;task.current?.cancel();setBusy(true);setError('');setProgress('');clearTimeout(compressTimer.current);
  const active=startPdfJob(job,event=>{if(operation.current!==request)return;if(event.type==='progress')setProgress(pdfMessageText(event.message,lang));},event=>{if(operation.current!==request)return;if(event.type==='preview')setSourcePreview(event.image);if(event.type==='compressed')setResultPreview(event.image);});task.current=active;
  try{const result=await active.result;if(operation.current===request&&result.type==='complete'){setOutputs(result.outputs);setProgress('');}}
  catch(cause){if(operation.current===request)setError(pdfMessageText(cause instanceof Error?cause.message:'notPdf',lang));}
  finally{if(operation.current===request){task.current=null;setBusy(false);}}
 }
 async function inspect(files:File[],append:boolean){
  if(!files.length)return;changed();setError('');
  const combined=append?[...entries.map(item=>item.file),...files]:mode==='merge'?files:[files[0]];
  try{validateFiles(mode==='merge'?combined:combined.slice(0,1));}catch(cause){setError(pdfMessageText(cause instanceof Error?cause.message:'notPdf',lang));return;}
  const request=operation.current;setBusy(true);setProgress(en?'Checking PDFs…':'Memeriksa PDF…');
  const active=startPdfJob({kind:'inspect',files:combined},event=>{if(operation.current===request&&event.type==='progress')setProgress(pdfMessageText(event.message,lang));});task.current=active;
  try{const result=await active.result;if(operation.current!==request||result.type!=='inspected')return;const next=result.inputs.map((info,i)=>({...info,id:append&&i<entries.length?entries[i]!.id:String(++idCounter.current),file:combined[i]!}));setEntries(next);setComparePage(1);setPages(mode!=='merge'&&next[0]?Array.from({length:next[0].pages},(_,i)=>({id:String(++idCounter.current),number:i+1})):[]);setSelected([]);setGroups(mode==='split'?[[]]:[]);setActiveGroup(0);setProgress('');}
  catch(cause){if(operation.current===request)setError(pdfMessageText(cause instanceof Error?cause.message:'notPdf',lang));}
  finally{if(operation.current===request){setBusy(false);task.current=null;}}
 }
 function changeMode(next:Mode){changed();setMode(next);setEntries([]);setPages([]);setSelected([]);setGroups(next==='split'?[[]]:[]);setActiveGroup(0);}
 function move<T>(list:T[],from:number,to:number){if(from<0||to<0||to>=list.length||from===to)return list;const result=[...list];const [item]=result.splice(from,1);result.splice(to,0,item);return result;}
 function reorder(id:string,target:string){if(busy||!pages.some(p=>p.id===id))return;changed();setPages(old=>move(old,old.findIndex(p=>p.id===id),old.findIndex(p=>p.id===target)));}
 function toggle(page:Page){changed();if(selected.includes(page.id))setSelected(old=>old.filter(id=>id!==page.id));else setSelected(old=>[...old,page.id]);}
 function run(){clearResult();if(mode==='merge')void process({kind:'merge',files:entries.map(item=>item.file)});if(mode==='extract')void process({kind:'extract',files:[file!],selection:chosenPages.join(','),order:chosenPages});if(mode==='split')void process({kind:'split',files:[file!],selection:'',groups});}
 useEffect(()=>{clearTimeout(compressTimer.current);if(mode!=='compress'||!file)return;compressTimer.current=setTimeout(()=>{const key=`${file.name}:${file.size}:${preset}`;if(compressKey.current===key)return;compressKey.current=key;clearResult();void process({kind:'compress',files:[file],preset});},400);return()=>clearTimeout(compressTimer.current);},[file,preset,mode]);
 return <div className="pdf-tools pdf-modern">
  <div className="heading pdf-heading"><p className="eyebrow">{en?'DOCUMENT TOOLS':'DOKUMEN'}</p><h1>{en?'PDF Tools':'Alat PDF'}</h1></div>
  <p className="pdf-private">{t('File diproses di browser, tanpa unggah.')} · {en?'Up to':'Maksimal'} {mode==='merge'?`${LIMITS.files} PDF, 25 MiB ${en?'each':'per file'}, 50 MiB ${en?'total':'total'}`:mode==='compress'?`1 PDF, 15 MiB, 60 ${en?'pages':'halaman'}`:'1 PDF, 25 MiB, 300 halaman'}</p>
  <div className="pdf-modern-layout"><section className="card pdf-modern-controls editor-stack">
   <Field id={`${uid}-mode`} label={en?'Operation':'Operasi'}><select id={`${uid}-mode`} value={mode} disabled={busy} onChange={e=>changeMode(e.target.value as Mode)}>{(Object.keys(options) as Mode[]).map(key=><option key={key} value={key}>{t(options[key])}</option>)}</select></Field>
   <FileDrop label={entries.length?(en?'Add or replace PDF files':mode==='merge'?'Tambah PDF':'Ganti PDF'):t(mode==='merge'?'Seret PDF ke sini atau klik untuk memilih':'Klik atau seret file PDF')} accept="application/pdf,.pdf" disabled={busy} onFiles={mode==='merge'?files=>void inspect(files,true):undefined} onFile={value=>void inspect([value],false)}/>
   {error&&<p className="notice error" role="alert">{error}</p>}{progress&&<p className="pdf-status" role="status">{progress}</p>}{busy&&<button className="button" type="button" onClick={()=>{stop();clearResult();}}>{t('Batal')}</button>}
   {entries.length>0&&mode==='merge'&&<div><h3>{en?'PDF files':'File PDF'}</h3><ol className="pdf-inputs">{entries.map((item,index)=><li key={item.id}><span className="pdf-file-mark">PDF</span><span className="pdf-file"><strong>{item.file.name}</strong><small>{item.pages} {en?'pages':'halaman'} · {byte(item.file.size)}</small></span><span className="pdf-order"><button className="button" type="button" aria-label={en?`Move ${item.file.name} up`:`Naikkan ${item.file.name}`} disabled={busy||index===0} onClick={()=>{changed();setEntries(old=>move(old,index,index-1));}}>↑</button><button className="button" type="button" aria-label={en?`Move ${item.file.name} down`:`Turunkan ${item.file.name}`} disabled={busy||index===entries.length-1} onClick={()=>{changed();setEntries(old=>move(old,index,index+1));}}>↓</button><button className="button danger" type="button" disabled={busy} aria-label={en?`Remove ${item.file.name}`:`Hapus ${item.file.name}`} onClick={()=>{changed();setEntries(old=>old.filter(e=>e.id!==item.id));}}><Icon name="close" size={16}/></button></span></li>)}</ol></div>}
   {entries.length>0&&mode!=='merge'&&<p className="pdf-selected-file"><strong>{file?.name}</strong><small>{entry.pages} {en?'pages':'halaman'} · {byte(file!.size)}</small></p>}
   {mode==='extract'&&<><p className="editor-hint">{en?'Drag the handle or use the arrow buttons to reorder pages.':'Seret pegangan atau gunakan tombol panah untuk mengurutkan halaman.'}</p><Field id={`${uid}-selection`} label={en?'Selected page order':'Urutan halaman terpilih'}><input id={`${uid}-selection`} readOnly value={chosenPages.join(', ')} placeholder={en?'Select pages from the preview':'Pilih halaman dari pratinjau'}/></Field></>}
   {mode==='split'&&entry&&<><p className="editor-hint">{en?'Choose a part, then select pages in the preview.':'Pilih bagian, lalu centang halaman di pratinjau.'}</p>
    <div className="actions">{groups.map((group,i)=><button type="button" key={i} className="button" aria-pressed={i===activeGroup} onClick={()=>setActiveGroup(i)}>{t('Bagian')} {i+1} · {group.length}</button>)}</div>
    <div className="actions"><button className="button" type="button" disabled={busy||groups.length>=LIMITS.splitFiles} onClick={()=>{changed();setActiveGroup(groups.length);setGroups([...groups,[]]);}}>{t('Tambah bagian')}</button><button className="button" type="button" disabled={busy||groups.length<=1} onClick={()=>{changed();setGroups(groups.filter((_,i)=>i!==activeGroup));setActiveGroup(Math.max(0,activeGroup-1));}}>{t('Hapus bagian')}</button></div>
   </>}
   {mode==='compress'&&<><Field id={`${uid}-preset`} label={en?'Raster quality':'Kualitas raster'}><select id={`${uid}-preset`} value={preset} onChange={e=>{changed();setPreset(e.target.value as Preset);}}>{Object.entries(PRESETS).map(([key,value])=><option key={key} value={key}>{en?{sharp:'Sharp',balanced:'Balanced',small:'Small'}[key]:value.label}</option>)}</select></Field><p className="pdf-warning">{en?'Rasterisation turns text into images. Text, links and form fields may no longer be selectable.':'Raster mengubah teks menjadi gambar. Teks, tautan, dan formulir mungkin tidak bisa dipilih lagi.'}</p><p className="editor-hint">{t('Tampilan hasil diperbarui otomatis.')}</p>{file&&!busy&&!outputs.length&&<button type="button" className="button" onClick={()=>{clearResult();void process({kind:'compress',files:[file],preset});}}>{en?'Run compression':'Jalankan kompresi'}</button>}</>}
   {mode!=='compress'&&<button className="button primary" type="button" disabled={busy||!canRun} onClick={run}>{busy?t('Memproses…'):t(jobLabel)}</button>}
  </section>
  <section className="card pdf-modern-preview editor-stack">
   <h2>{t(mode==='merge'?'Urutan hasil':mode==='compress'?'Pratinjau dan hasil':'Pratinjau PDF')}</h2>
   {mode==='merge'&&(entries.length?<div className="pdf-merge-previews">{entries.map(item=><article key={item.id}><PdfThumbnails file={item.file} pages={item.pages}/><strong>{item.file.name}</strong></article>)}</div>:<p>{t('Belum ada file dipilih')}</p>)}
   {(mode==='extract'||mode==='split')&&(entry&&pages.length?<PdfPreviewDocument key={entry.id} file={entry.file}><DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={({active,over})=>{if(over&&mode==='extract')reorder(String(active.id),String(over.id));}}><div className="pdf-page-grid">{pages.map((page,index)=>{
    const checked=mode==='extract'?selected.includes(page.id):!!groups[activeGroup]?.includes(page.number);
    const pageLabel=`${en?'Page':'Halaman'} ${page.number}`;
    return <PdfOrderCard key={page.id} page={page} checked={checked} reorderable={mode==='extract'} busy={busy} dragLabel={en?`Drag page ${page.number}`:`Seret halaman ${page.number}`}>
     <PdfThumbnail number={page.number}/><label><input type="checkbox" checked={checked} disabled={busy} aria-label={en?`Select page ${page.number}`:`Pilih halaman ${page.number}`} onChange={()=>{if(mode==='extract')toggle(page);else{changed();setGroups(old=>old.map((g,i)=>i===activeGroup?(checked?g.filter(n=>n!==page.number):[...g,page.number].sort((a,b)=>a-b)):g));}}}/>{pageLabel}</label>
     {mode==='extract'&&<div className="actions"><button className="button" type="button" disabled={busy||index===0} aria-label={en?`Move page ${page.number} earlier`:`Majukan halaman ${page.number}`} onClick={()=>reorder(page.id,pages[index-1]!.id)}>↑</button><button className="button" type="button" disabled={busy||index===pages.length-1} aria-label={en?`Move page ${page.number} later`:`Mundurkan halaman ${page.number}`} onClick={()=>reorder(page.id,pages[index+1]!.id)}>↓</button></div>}
    </PdfOrderCard>;
   })}</div></DndContext></PdfPreviewDocument>:<p>{t('Belum ada file dipilih')}</p>)}
   {mode==='compress'&&<>{entry&&entry.pages>1&&<Field id={`${uid}-compare-page`} label={en?'Preview page':'Halaman pratinjau'}><select id={`${uid}-compare-page`} value={comparePage} onChange={e=>setComparePage(Number(e.target.value))}>{pages.map(page=><option key={page.id} value={page.number}>{page.number}</option>)}</select></Field>}<div className="pdf-compare"><figure><figcaption>{t('PDF asli')}</figcaption>{comparePage!==1&&entry?<PdfPreviewDocument key={entry.id} file={entry.file}><PdfThumbnail key={comparePage} number={comparePage}/></PdfPreviewDocument>:originalUrl?<img className="pdf-live-image" src={originalUrl} alt={en?'Original PDF page':'Halaman PDF asli'}/>:<p>{busy?t('Memproses…'):t('Belum ada file dipilih')}</p>}{file&&<small>{byte(file.size)}</small>}</figure><figure><figcaption>{t('Hasil kompresi')}</figcaption>{comparePage!==1&&comparisonFile?<PdfPreviewDocument key={outputs[0]!.bytes.byteLength} file={comparisonFile}><PdfThumbnail key={comparePage} number={comparePage}/></PdfPreviewDocument>:comparePage===1&&compressedUrl?<img className="pdf-live-image" src={compressedUrl} alt={en?'Compressed PDF page':'Halaman PDF hasil kompresi'}/>:<p>{file?t('Membuat hasil kompresi otomatis…'):t('Belum ada file dipilih')}</p>}{outputs[0]&&<small>{byte(outputs[0].bytes.byteLength)} · {outputs[0].bytes.byteLength<file!.size?`${Math.round((1-outputs[0].bytes.byteLength/file!.size)*100)}% ${en?'smaller':'lebih kecil'}`:en?'Not smaller':'Tidak lebih kecil'}</small>}</figure></div></>}
  </section>
  {outputs.length>0&&<section className="card pdf-result"><h2>{en?'Downloads':'Unduhan'}</h2><ul className="pdf-results">{outputs.map(output=><li key={output.name}><strong>{output.name}</strong><span>{byte(output.bytes.byteLength)}</span><Download output={output} label={t('Unduh PDF')}/></li>)}</ul></section>}
  </div>
 </div>;
}
function PdfOrderCard({page,checked,reorderable,busy,dragLabel,children}:{page:Page;checked:boolean;reorderable:boolean;busy:boolean;dragLabel:string;children:ReactNode}){
 const drag=useDraggable({id:page.id,disabled:!reorderable||busy}),drop=useDroppable({id:page.id,disabled:!reorderable||busy});
 return <article ref={drop.setNodeRef} data-page-id={page.id} data-page-number={page.number} className="pdf-page-card" data-selected={checked} data-drop-target={drop.isOver&&!drag.isDragging||undefined}>
  <div className="pdf-order-content" ref={drag.setNodeRef} style={drag.transform?{transform:`translate3d(${drag.transform.x}px,${drag.transform.y}px,0)`,zIndex:2,pointerEvents:'none'}:undefined}>
   {children}
   {reorderable&&<div className="pdf-drag-row"><button type="button" className="button pdf-drag-handle" disabled={busy} ref={drag.setActivatorNodeRef} {...drag.listeners} aria-label={dragLabel} title={dragLabel}><Icon name="grip" size={20}/></button></div>}
  </div>
 </article>;
}
function useObjectUrl(blob?:Blob){const [url,setUrl]=useState('');useEffect(()=>{if(!blob){setUrl('');return;}const value=URL.createObjectURL(blob);setUrl(value);return()=>URL.revokeObjectURL(value);},[blob]);return url;}
function Download({output,label}:{output:PdfOutput;label:string}){const [url,setUrl]=useState('');useEffect(()=>{const value=URL.createObjectURL(new Blob([new Uint8Array(output.bytes).buffer],{type:'application/pdf'}));setUrl(value);return()=>URL.revokeObjectURL(value);},[output]);return url?<a className="button primary" href={url} download={output.name}>{label}</a>:null;}