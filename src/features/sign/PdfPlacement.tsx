import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';
import { Field } from '../../DocumentStyle';
import { useLanguage } from '../../language';
import type { Signature } from '../../db';
import { applySignatureToPages, type PagePlacement, type VisualPlacement } from './pdf';

GlobalWorkerOptions.workerSrc = workerUrl;
const clamp=(x:number, max:number)=>Math.min(Math.max(0,x),Math.max(0,max));
const defaultBox={x:.65,y:.78,width:.25};
type Box=typeof defaultBox;
type Stamp={id:string;group:string;page:number;signature:Signature;box:Box};
type Viewport=ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['getViewport']>;
function fit(box:Box,viewport:Viewport|undefined,signature:Signature|undefined){
 const aspect=viewport&&signature?viewport.width*signature.height/(viewport.height*signature.width):1;
 const max=Math.min(1,1/aspect),width=Math.max(Math.min(.025,max),clamp(box.width,max)),height=width*aspect;
 return {x:clamp(box.x,1-width),y:clamp(box.y,1-height),width,height,aspect,max};
}
function toPdf(box:Box,v:Viewport,signature:Signature):VisualPlacement{
 const {x,y,width,height}=fit(box,v,signature);
 const [px,py]=v.convertToPdfPoint(x*v.width,(y+height)*v.height);
 const [rx,ry]=v.convertToPdfPoint((x+width)*v.width,(y+height)*v.height);
 const [tx,ty]=v.convertToPdfPoint(x*v.width,y*v.height);
 return {x:px,y:py,width:Math.hypot(rx-px,ry-py),height:Math.hypot(tx-px,ty-py),angle:Math.atan2(ry-py,rx-px)*180/Math.PI};
}
export default function PdfPlacement({file,page,signature,download}: {file:File;page:number;signature?:Signature;download:(blob:Blob,name:string)=>void}) {
 const {lang}=useLanguage(), en=lang==='en';
 const [doc,setDoc]=useState<PDFDocumentProxy>();
 const [view,setView]=useState<Awaited<ReturnType<PDFDocumentProxy['getPage']>>>();
 const [failed,setFailed]=useState(false);
 const [stamps,setStamps]=useState<Stamp[]>([]);
 const [selection,setSelection]=useState<Record<number,string>>({});
 const [applied,setApplied]=useState(false);
 const [busy,setBusy]=useState(false), [status,setStatus]=useState<'saved'|'error'>();
 const local=stamps.filter(stamp=>stamp.page===page);
 const active=local.find(stamp=>stamp.id===selection[page])??local.at(-1);
 const pick=(id:string)=>setSelection(old=>({...old,[page]:id}));
 function add(target:number,image:Signature,box:Box){
  const id=crypto.randomUUID();setStamps(old=>[...old,{id,group:id,page:target,signature:image,box}]);
  setSelection(old=>({...old,[target]:id}));setStatus(undefined);setApplied(false);
 }
 function changeBox(id:string,box:Box){setStamps(old=>old.map(stamp=>stamp.id===id?{...stamp,box}:stamp));setStatus(undefined);setApplied(false);}
 const setBox=(value:Box)=>{if(active)changeBox(active.id,value);};
 const canvas=useRef<HTMLCanvasElement>(null), stage=useRef<HTMLDivElement>(null);
 const drag=useRef<{id:number;stamp:string;mode:'move'|'resize';startX:number;startY:number;box:Box;height:number;aspect:number;max:number}|null>(null);
 useEffect(()=>{
  let alive=true, task:ReturnType<typeof getDocument>|undefined;
  void file.arrayBuffer().then(data=>{
   if(!alive)return;
   task=getDocument({data,disableFontFace:false,enableXfa:false,useWasm:false,useSystemFonts:true,stopAtErrors:true});
   return task.promise.then(value=>{if(alive)setDoc(value);});
  }).catch(()=>{if(alive)setFailed(true);});
  return ()=>{alive=false;void task?.destroy().catch(()=>{});};
 },[file]);
 useEffect(()=>{
  if(!doc)return;
  setFailed(false);
  let alive=true, render:ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']>|undefined;
  void doc.getPage(page).then(pdfPage=>{
   const el=canvas.current;if(!alive||!el)return;
   const original=pdfPage.getViewport({scale:1});
   const viewport=pdfPage.getViewport({scale:Math.min(2,1300/Math.max(original.width,original.height))});
   el.width=Math.ceil(viewport.width);el.height=Math.ceil(viewport.height);
   render=pdfPage.render({canvas:el,viewport});
   return render.promise.then(()=>{if(alive)setView(pdfPage);});
  }).catch(()=>{if(alive)setFailed(true);});
  return ()=>{alive=false;render?.cancel();};
 },[doc,page]);
 const current=view?.pageNumber===page?view:undefined;
 const viewport=current?.getViewport({scale:1});
 const {x,y,width,height,max}=fit(active?.box??defaultBox,viewport,active?.signature);
 const canAdd=!!(current&&signature&&!busy&&!failed);
 const addHint=en?'Click or tap to add a signature here':'Klik atau tap untuk tambahkan tanda tangan di sini';
 function applyToAll(){
  if(!active||!doc||busy)return;
  const box={x,y,width};
  setStamps(old=>{
   const pages=new Set(old.filter(stamp=>stamp.group===active.group).map(stamp=>stamp.page));
   return [...old.map(stamp=>stamp.group===active.group?{...stamp,box}:stamp),...Array.from({length:doc.numPages},(_,i)=>i+1).filter(n=>!pages.has(n)).map(n=>({...active,id:`${active.group}:${n}`,page:n,box}))];
  });
  setStatus(undefined);setApplied(true);
 }
 async function exportPdf(){
  if(!doc||!stamps.length||busy)return;
  setBusy(true);setStatus(undefined);
  try{
   const placements:PagePlacement[]=[],viewports=new Map<number,Viewport>();
   for(const stamp of stamps){
    let v=viewports.get(stamp.page);
    if(!v){v=(await doc.getPage(stamp.page)).getViewport({scale:1});viewports.set(stamp.page,v);}
    placements.push({page:stamp.page,position:toPdf(stamp.box,v,stamp.signature),image:stamp.signature.image});
   }
   download(await applySignatureToPages(file,placements),`${file.name.replace(/\.pdf$/i,'')}-signed.pdf`);setStatus('saved');
  }catch{setStatus('error');}finally{setBusy(false);}
 }
 function start(e:PointerEvent,mode:'move'|'resize',stamp:Stamp){
  if(e.button!==0||busy)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);pick(stamp.id);
  const {x,y,width,height,aspect,max}=fit(stamp.box,viewport,stamp.signature);
  drag.current={id:e.pointerId,stamp:stamp.id,mode,startX:e.clientX,startY:e.clientY,box:{x,y,width},height,aspect,max};
 }
 function move(e:PointerEvent){
  const d=drag.current,b=stage.current?.getBoundingClientRect();if(!d||d.id!==e.pointerId||!b)return;
  const dx=(e.clientX-d.startX)/b.width,dy=(e.clientY-d.startY)/b.height;
  if(d.mode==='move')changeBox(d.stamp,{...d.box,x:clamp(d.box.x+dx,1-d.box.width),y:clamp(d.box.y+dy,1-d.height)});
  else changeBox(d.stamp,{...d.box,width:Math.max(Math.min(.025,d.max),clamp(d.box.width+(Math.abs(dx)>=Math.abs(dy/d.aspect)?dx:dy/d.aspect),Math.min(d.max,1-d.box.x,(1-d.box.y)/d.aspect)))});
 }
 const end=()=>{drag.current=null;};
 return <div className="editor-stack sign-preview">
  <h3>{en?'PDF preview':'Pratinjau PDF'}</h3>
  <p className="editor-hint">{signature?addHint:(en?'Choose a signature above to place it on the PDF.':'Pilih tanda tangan di atas untuk menempelkannya ke PDF.')}</p>
  {failed?<p role="alert">{en?'Could not render this PDF.':'PDF ini tidak dapat ditampilkan.'}</p>:!current&&<p role="status">{en?'Rendering page…':'Memuat halaman…'}</p>}
  <div className="sign-sheet" ref={stage} hidden={!current||failed}>
   <canvas ref={canvas} aria-label={en?'PDF page':'Halaman PDF'}/>
   {canAdd&&<button type="button" className="sign-place" aria-label={addHint} onClick={e=>{
    if(!signature)return;
    const bounds=e.currentTarget.getBoundingClientRect(), rect=fit(defaultBox,viewport,signature);
    add(page,signature,e.detail===0?defaultBox:{x:clamp((e.clientX-bounds.left)/bounds.width-rect.width/2,1-rect.width),y:clamp((e.clientY-bounds.top)/bounds.height-rect.height/2,1-rect.height),width:rect.width});
   }}><span aria-hidden="true" className="sign-place-tooltip">{addHint}</span></button>}
   {current&&local.map(stamp=>{
    const rect=fit(stamp.box,viewport,stamp.signature), selected=stamp.id===active?.id;
    return <div key={stamp.id} className="sign-overlay" data-selected={selected} style={{left:`${rect.x*100}%`,top:`${rect.y*100}%`,width:`${rect.width*100}%`,height:`${rect.height*100}%`}}>
     <button type="button" className="sign-drag" aria-label={en?'Move signature':'Geser tanda tangan'} aria-pressed={selected} onClick={()=>pick(stamp.id)} onPointerDown={e=>start(e,'move',stamp)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><img src={stamp.signature.image} alt="" draggable={false}/></button>
     {selected&&<button type="button" className="sign-resize" aria-label={en?'Resize signature':'Ubah ukuran tanda tangan'} onPointerDown={e=>start(e,'resize',stamp)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>↘</button>}
     {selected&&<button type="button" className="sign-remove" disabled={busy} aria-label={en?'Remove signature from page':'Hapus tanda tangan dari halaman'} onClick={()=>{setStamps(old=>old.filter(item=>item.id!==stamp.id));setStatus(undefined);setApplied(false);}}>×</button>}
    </div>;
   })}
  </div>
  {current&&!failed&&active&&<><details><summary>{en?'Fine-tune position and size':'Atur posisi dan ukuran dengan presisi'}</summary><div className="editor-grid">
   <Field label={en?'Left position':'Posisi dari kiri'}><input type="range" min={0} max={Math.max(0,1-width)} step="any" value={x} onChange={e=>setBox({x:Number(e.target.value),y,width})}/></Field>
   <Field label={en?'Top position':'Posisi dari atas'}><input type="range" min={0} max={Math.max(0,1-height)} step="any" value={y} onChange={e=>setBox({x,y:Number(e.target.value),width})}/></Field>
   <Field label={en?'Signature size':'Ukuran tanda tangan'}><input type="range" min={Math.min(.025,max)} max={max} step="any" value={width} onChange={e=>setBox({x,y,width:Number(e.target.value)})}/></Field>
  </div></details></>}
  <div className="actions">{current&&!failed&&active&&doc&&doc.numPages>1&&<button type="button" className="button" disabled={busy} onClick={applyToAll}>{en?'Apply to all pages':'Terapkan ke semua halaman'}</button>}<button type="button" className="button primary" disabled={busy||!doc||!stamps.length} onClick={()=>void exportPdf()}>{busy?(en?'Processing…':'Memproses…'):(en?'Download signed PDF':'Unduh PDF bertanda tangan')}</button></div>
  {applied&&<p className="editor-hint" role="status">{en?'Selected signature applied to all pages.':'Tanda tangan terpilih diterapkan ke semua halaman.'}</p>}
  {status==='saved'&&<p className="notice" role="status">{en?'The PDF is ready to download.':'PDF berhasil dibuat.'}</p>}
  {status==='error'&&<p className="notice error" role="alert">{en?'Could not export the signed PDF.':'PDF bertanda tangan gagal diekspor.'}</p>}
 </div>;
}
