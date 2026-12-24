import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {getDocument,GlobalWorkerOptions,type PDFDocumentProxy} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';
import {useLanguage} from '../../language';
GlobalWorkerOptions.workerSrc=workerUrl;
const Context=createContext<{doc?:PDFDocumentProxy;failed:boolean}>({failed:false});
export function PdfPreviewDocument({file,children}:{file:File;children:ReactNode}){
 const [state,setState]=useState<{doc?:PDFDocumentProxy;failed:boolean}>({failed:false});
 useEffect(()=>{
  let alive=true,task:ReturnType<typeof getDocument>|undefined;
  void file.arrayBuffer().then(async data=>{
   if(!alive)return;
   task=getDocument({data,stopAtErrors:true,enableXfa:false,useWasm:false,useSystemFonts:true,maxImageSize:12_000_000,canvasMaxAreaInBytes:16*1024*1024});
   const doc=await task.promise;if(alive)setState({doc,failed:false});
  }).catch(()=>{if(alive)setState({failed:true});});
  return()=>{alive=false;void task?.destroy().catch(()=>{});};
 },[file]);
 return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function PdfThumbnail({number}:{number:number}){
 const {lang}=useLanguage(),{doc,failed}=useContext(Context),[visible,setVisible]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(false);
 const frame=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const observer=new IntersectionObserver(([entry])=>{if(entry?.isIntersecting){setVisible(true);observer.disconnect();}},{rootMargin:'180px'});
  if(frame.current)observer.observe(frame.current);return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!visible||!doc)return;
  let alive=true,render:ReturnType<Awaited<ReturnType<typeof doc.getPage>>['render']>|undefined;
  setReady(false);setError(false);
  void doc.getPage(number).then(async page=>{
   const el=canvas.current;if(!alive||!el)return;
   const base=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(420/base.width,520/base.height)});
   el.width=Math.ceil(viewport.width);el.height=Math.ceil(viewport.height);
   render=page.render({canvas:el,viewport,background:'#fff'});await render.promise;
   if(alive)setReady(true);
  }).catch(()=>{if(alive)setError(true);});
  return()=>{alive=false;render?.cancel();};
 },[doc,number,visible]);
 return <div ref={frame} className="pdf-thumbnail"><canvas ref={canvas} hidden={!ready} role="img" aria-label={lang==='en'?`PDF page ${number}`:`Halaman PDF ${number}`}/>{(failed||error)&&<small>{lang==='en'?'Preview unavailable':'Pratinjau tidak tersedia'}</small>}</div>;
}
export default function PdfThumbnails({file,pages}:{file:File;pages:number}){
 return <PdfPreviewDocument file={file}><div className="pdf-preview-strip">{Array.from({length:pages},(_,i)=><figure key={i}><PdfThumbnail number={i+1}/><figcaption>{i+1}</figcaption></figure>)}</div></PdfPreviewDocument>;
}