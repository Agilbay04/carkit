import './photo-live.css';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useLanguage } from '../../language';
import { Field, FileDrop } from '../../DocumentStyle';
import { centeredCrop, constrainCrop, cropOutputSize, moveCrop, printSizes, ratios, resizeCrop, sharpenPixels, type CropRect, type Ratio } from './image';
import './photo.css';

type ImageInfo = {name:string;width:number;height:number;url:string;format:Options['format']};
type Output = {url:string;name:string;bytes:number;width:number;height:number};
type Options = {brightness:number;contrast:number;sharpness:number;maxDimension:number;format:'image/jpeg'|'image/png'|'image/webp';quality:number;targetKB:number;print?:keyof typeof printSizes};
function resultSize(crop:CropRect,options:Options){if(!options.print)return cropOutputSize(crop,options.maxDimension);const [width,height]=printSizes[options.print];return {width,height};}
const defaults:Options={brightness:100,contrast:100,sharpness:0,maxDimension:1600,format:'image/jpeg',quality:.85,targetKB:0};
const maxFile=25*1024*1024,maxPixels=40_000_000;
const labels:Record<string,string>={
 'ALAT KARIER / FOTO':'CAREER TOOLS / PHOTO','Photo Editor':'Photo Editor','Editor Foto':'Photo Editor','Potong foto sesuai kebutuhan, buat lebih jelas, dan atur ukuran file. Semua proses berlangsung di browser.':'Crop photos to fit, make them clearer, and control the file size. Everything happens in your browser.',
 'Pilih foto':'Choose photo','JPG, PNG, atau WebP · maksimal 25 MB.':'JPG, PNG, or WebP · 25 MB maximum.','Ganti foto':'Replace photo','Belum ada foto dipilih.':'No photo selected.',
 'Rasio crop':'Crop ratio','Bebas':'Free','Geser bingkai untuk memilih bagian foto. Tarik pojok kanan bawah untuk mengubah ukuran.':'Drag the frame to choose the part of the photo. Pull the bottom-right corner to resize.',
 'Posisi dan ukuran crop':'Crop position and size','X':'X','Y':'Y','Lebar':'Width','Tinggi':'Height','Kecerahan':'Brightness','Kontras':'Contrast','Ketajaman':'Sharpness','Perjelas otomatis':'Auto enhance','Atur ulang':'Reset',
 'Maksimal sisi terpanjang':'Maximum longest side','Format hasil':'Output format','Kualitas':'Quality','Target ukuran (KB)':'Target size (KB)','Kosongkan untuk kualitas terbaik.':'Leave empty for the best quality.',
 'Foto asli':'Original photo','Ukuran hasil':'Output size','Unduh foto':'Download photo','Memproses foto…':'Processing photo…','Foto siap diunduh.':'Your photo is ready to download.',
 'File tidak dapat dibuka. Gunakan JPG, PNG, atau WebP yang valid.':'This file could not be opened. Use a valid JPG, PNG, or WebP image.','Ukuran file melebihi 25 MB.':'The file is larger than 25 MB.',
 'Resolusi foto terlalu besar. Maksimal 40 megapiksel.':'The photo resolution is too high. The maximum is 40 megapixels.','Foto gagal diproses. Coba pengaturan lain atau gunakan foto lebih kecil.':'The photo could not be processed. Try different settings or a smaller photo.',
 'PNG tanpa kompresi kualitas. Target ukuran berlaku untuk JPEG dan WebP.':'PNG does not use quality compression. A size target applies to JPEG and WebP.',
 'Target tidak tercapai. Unduhan memakai hasil terkecil yang bisa dibuat dengan pengaturan ini.':'The target was not reached. The download uses the smallest result these settings can produce.',
 'Reset':'Reset','Proses di perangkat ini':'Processed on this device','Tanpa unggah':'No uploads',
 'Pengaturan':'Settings','Pratinjau':'Preview','Hasil':'Result',
};

function bytes(value:number,lang:string){return value>=1024*1024?`${(value/1024/1024).toFixed(2)} MB`:`${Math.round(value/1024)} KB`;}
async function loadImage(file:File):Promise<ImageInfo>{
 if(file.size>maxFile)throw new Error('size');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const header=String.fromCharCode(...bytes);
 const format=header.startsWith('\x89PNG\r\n\x1a\n')?'image/png':bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':header.startsWith('RIFF')&&header.slice(8)==='WEBP'?'image/webp':undefined;
 if(!format)throw new Error('type');
 return new Promise((resolve,reject)=>{
 const url=URL.createObjectURL(file.slice(0,file.size,format)),img=new Image();
 img.onload=()=>{if(img.naturalWidth*img.naturalHeight>maxPixels){URL.revokeObjectURL(url);reject(new Error('pixels'));return;}resolve({name:file.name,width:img.naturalWidth,height:img.naturalHeight,url,format});};
 img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('type'));};img.src=url;
});}
async function canvasBlob(canvas:HTMLCanvasElement,format:string,quality:number){return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('encode')),format,quality));}
function drawEdited(canvas:HTMLCanvasElement,source:HTMLImageElement,crop:CropRect,options:Options,size:{width:number;height:number}){
 canvas.width=size.width;canvas.height=size.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('canvas');
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.filter=`brightness(${options.brightness}%) contrast(${options.contrast}%)`;
 ctx.drawImage(source,crop.x,crop.y,crop.width,crop.height,0,0,size.width,size.height);ctx.filter='none';
 if(options.sharpness>0){const pixels=ctx.getImageData(0,0,size.width,size.height);pixels.data.set(sharpenPixels(pixels.data,size.width,size.height,options.sharpness));ctx.putImageData(pixels,0,0);}
 return ctx;
}
async function render(source:HTMLImageElement,crop:CropRect,options:Options){
 const canvas=document.createElement('canvas'),ctx=drawEdited(canvas,source,crop,options,resultSize(crop,options));
 let blob=await canvasBlob(canvas,options.format,options.quality);
 const target=options.targetKB*1024;let reached=true;
 if(target>0&&options.format!=='image/png'&&blob.size>target){
  reached=false;
  for(let i=1;i<=7&&blob.size>target;i++){
   if(!options.print){const scale=Math.max(.55,Math.sqrt(target/blob.size)*.94);const w=Math.max(1,Math.round(canvas.width*scale)),h=Math.max(1,Math.round(canvas.height*scale));const temp=document.createElement('canvas');temp.width=w;temp.height=h;const tc=temp.getContext('2d')!;tc.imageSmoothingQuality='high';tc.drawImage(canvas,0,0,w,h);canvas.width=w;canvas.height=h;ctx.drawImage(temp,0,0,w,h);}
   const candidate=await canvasBlob(canvas,options.format,Math.max(.35,options.quality-i*.09));if(!options.print||candidate.size<blob.size)blob=candidate;
  }
  reached=blob.size<=target;
 }
 return {blob,width:canvas.width,height:canvas.height,reached};
}
export default function PhotoPage(){
 const {lang}=useLanguage();const t=(s:string)=>lang==='en'?(labels[s]??s):s;
 const [image,setImage]=useState<ImageInfo>();const [crop,setCrop]=useState<CropRect>();const [ratio,setRatio]=useState<Ratio>('free');
 const [options,setOptions]=useState<Options>(defaults);const [output,setOutput]=useState<Output>();const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');const [targetMissed,setTargetMissed]=useState(false);
 const preview=useRef<HTMLImageElement>(null);const frame=useRef<HTMLDivElement>(null);const sourceRef=useRef<HTMLImageElement|null>(null);
 const imageUrlRef=useRef<string|undefined>(undefined);const outputUrlRef=useRef<string|undefined>(undefined);
 const editedCanvas=useRef<HTMLCanvasElement>(null),[loaded,setLoaded]=useState('');
 useEffect(()=>{
  const source=preview.current,canvas=editedCanvas.current;
  if(!source||!canvas||!crop||!image||loaded!==image.url)return;
  const frame=requestAnimationFrame(()=>{const size=resultSize(crop,options),scale=Math.min(1,800/Math.max(size.width,size.height));drawEdited(canvas,source,crop,options,{width:Math.max(1,Math.round(size.width*scale)),height:Math.max(1,Math.round(size.height*scale))});});
  return()=>cancelAnimationFrame(frame);
 },[loaded,image,crop,options]);
 const drag=useRef<{x:number;y:number;rect:CropRect;mode:'move'|'resize'}|null>(null);
 const activeRatio=options.print?printSizes[options.print][0]/printSizes[options.print][1]:ratios[ratio];
 useEffect(()=>()=>{if(imageUrlRef.current)URL.revokeObjectURL(imageUrlRef.current);if(outputUrlRef.current)URL.revokeObjectURL(outputUrlRef.current);},[]);
 function clearOutput(){if(outputUrlRef.current){URL.revokeObjectURL(outputUrlRef.current);outputUrlRef.current=undefined;}setOutput(undefined);setTargetMissed(false);}
 function update<K extends keyof Options>(key:K,value:Options[K]){setOptions(current=>({...current,[key]:value}));clearOutput();}
 async function choose(file?:File){if(!file)return;setError('');clearOutput();try{const info=await loadImage(file);if(imageUrlRef.current)URL.revokeObjectURL(imageUrlRef.current);imageUrlRef.current=info.url;setImage(info);setCrop(centeredCrop(info.width,info.height,ratios[ratio]));setOptions({...defaults,format:info.format});}catch(e){setError(e instanceof Error&&e.message==='size'?t('Ukuran file melebihi 25 MB.'):e instanceof Error&&e.message==='pixels'?t('Resolusi foto terlalu besar. Maksimal 40 megapiksel.'):t('File tidak dapat dibuka. Gunakan JPG, PNG, atau WebP yang valid.'));}}
 function chooseRatio(next:Ratio){setRatio(next);if(image)setCrop(centeredCrop(image.width,image.height,ratios[next]));update('print',undefined);}
 function choosePrint(value:keyof typeof printSizes|''){if(!value){chooseRatio(ratio);return;}const [w,h,presetRatio]=printSizes[value];setRatio(presetRatio);if(image)setCrop(centeredCrop(image.width,image.height,w/h));update('print',value);}
 function pointerDown(event:PointerEvent,mode:'move'|'resize'){if(!crop)return;event.preventDefault();event.stopPropagation();drag.current={x:event.clientX,y:event.clientY,rect:crop,mode};event.currentTarget.setPointerCapture(event.pointerId);}
 function pointerMove(event:PointerEvent){if(!drag.current||!crop||!image||!frame.current)return;const box=frame.current.getBoundingClientRect(),d=drag.current,dx=(event.clientX-d.x)*image.width/box.width,dy=(event.clientY-d.y)*image.height/box.height;setCrop(d.mode==='move'?moveCrop(d.rect,dx,dy,image.width,image.height):resizeCrop(d.rect,dx,dy,image.width,image.height,activeRatio));clearOutput();}
 async function process(){if(!image||!crop||!preview.current)return;setBusy(true);setError('');setTargetMissed(false);try{const source=preview.current;if(!source.complete)await source.decode();sourceRef.current=source;const result=await render(source,crop,options);if(outputUrlRef.current)URL.revokeObjectURL(outputUrlRef.current);const ext=result.blob.type==='image/jpeg'?'jpg':result.blob.type==='image/png'?'png':'webp';const base=image.name.replace(/\.[^.]+$/,'');const url=URL.createObjectURL(result.blob);outputUrlRef.current=url;setOutput({url,name:`${base}-carkit.${ext}`,bytes:result.blob.size,width:result.width,height:result.height});setTargetMissed(!result.reached);}catch{setError(t('Foto gagal diproses. Coba pengaturan lain atau gunakan foto lebih kecil.'));}finally{setBusy(false);}}
 function reset(){if(image)setCrop(centeredCrop(image.width,image.height,ratios[ratio]));setOptions({...defaults,format:image?.format??defaults.format});clearOutput();}
 const cropStyle=crop&&image?{left:`${crop.x/image.width*100}%`,top:`${crop.y/image.height*100}%`,width:`${crop.width/image.width*100}%`,height:`${crop.height/image.height*100}%`}:undefined;
 const outputSize=crop?resultSize(crop,options):null;
 return <div className="photo-page">
  <div className="heading"><p className="eyebrow">{t('ALAT KARIER / FOTO')}</p><h1>{t('Editor Foto')}</h1><p>{t('Potong foto sesuai kebutuhan, buat lebih jelas, dan atur ukuran file. Semua proses berlangsung di browser.')}</p></div>
  <p className="local-badge">{t('Proses di perangkat ini')} · {t('Tanpa unggah')}</p>
  {error&&<p className="notice error" role="alert">{error}</p>}
  <div className="photo-layout">
   <section className="card photo-controls editor-stack" aria-label={t('Pengaturan')}>
    <h2>{t('Pengaturan')}</h2>
    <fieldset className="editor-group"><legend>{t('Rasio crop')}</legend><div className="photo-ratios">{(Object.keys(ratios) as Ratio[]).map(key=><button type="button" key={key} className="button" aria-pressed={ratio===key} onClick={()=>chooseRatio(key)}>{key==='free'?t('Bebas'):key}</button>)}</div></fieldset>
    <Field id="print-photo" label={lang==='en'?'Print size preset':'Preset ukuran cetak'} hint={lang==='en'?'Pixel sizes are based on 300 DPI; set the physical size in your print dialog.':'Dimensi piksel mengacu pada 300 DPI; atur ukuran fisik di dialog cetak.'}><select id="print-photo" value={options.print??''} onChange={e=>choosePrint(e.target.value as keyof typeof printSizes|'')}><option value="">{lang==='en'?'Custom size':'Ukuran bebas'}</option>{Object.entries(printSizes).map(([size,[w,h]])=><option key={size} value={size}>{size}{size==='3R'?'':' cm'} · {w} × {h} px</option>)}</select></Field>
    <div className="photo-sliders">
     <Field label={t('Kecerahan')} hint={`${options.brightness}%`}><input type="range" min="60" max="150" value={options.brightness} onChange={e=>update('brightness',Number(e.target.value))}/></Field>
     <Field label={t('Kontras')} hint={`${options.contrast}%`}><input type="range" min="60" max="150" value={options.contrast} onChange={e=>update('contrast',Number(e.target.value))}/></Field>
     <Field label={t('Ketajaman')} hint={`${options.sharpness.toFixed(1)}`}><input type="range" min="0" max="2" step=".1" value={options.sharpness} onChange={e=>update('sharpness',Number(e.target.value))}/></Field>
    </div>
    <div className="actions"><button className="button" type="button" onClick={()=>{setOptions(current=>({...current,brightness:105,contrast:112,sharpness:.8}));clearOutput();}}>{t('Perjelas otomatis')}</button><button className="button" type="button" onClick={reset}>{t('Atur ulang')}</button></div>
    <fieldset className="editor-group"><legend>{lang==='en'?'Export settings':'Pengaturan ekspor'}</legend><div className="editor-grid">
     <Field label={t('Maksimal sisi terpanjang')}><input type="number" min="64" max="4096" disabled={!!options.print} value={options.print?Math.max(...printSizes[options.print].slice(0,2).map(Number)):options.maxDimension} onChange={e=>update('maxDimension',Math.min(4096,Math.max(64,Number(e.target.value)||64)))}/></Field>
     <Field id="photo-format" label={t('Format hasil')}><select id="photo-format" value={options.format} onChange={e=>update('format',e.target.value as Options['format'])}><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option><option value="image/png">PNG</option></select></Field>
     <Field id="photo-quality" label={t('Kualitas')} hint={`${Math.round(options.quality*100)}%`}><input id="photo-quality" type="range" min=".35" max="1" step=".05" value={options.quality} disabled={options.format==='image/png'} onChange={e=>update('quality',Number(e.target.value))}/></Field>
     <Field label={t('Target ukuran (KB)')} hint={t('Kosongkan untuk kualitas terbaik.')}><input type="number" min="0" max="20000" value={options.targetKB||''} disabled={options.format==='image/png'} onChange={e=>update('targetKB',Math.max(0,Number(e.target.value)||0))}/></Field>
    </div></fieldset>
    {options.format==='image/png'&&<p className="photo-help">{t('PNG tanpa kompresi kualitas. Target ukuran berlaku untuk JPEG dan WebP.')}</p>}
   </section>
   <section className="card photo-stage editor-stack" aria-label={t('Pratinjau')} onDragOver={e=>e.preventDefault()} onDrop={e=>{if(image){e.preventDefault();void choose(e.dataTransfer.files[0]);}}}>
    <div className="editor-panel-head"><h2>{t('Pratinjau')}</h2>{image&&<label className="button photo-upload">{t('Ganti foto')}<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={t('Ganti foto')} onChange={e=>{void choose(e.currentTarget.files?.[0]);e.currentTarget.value='';}}/></label>}</div>
    {!image?<FileDrop label={lang==='en'?'Drop a photo or click to choose':'Seret foto atau klik untuk memilih'} hint={t('JPG, PNG, atau WebP · maksimal 25 MB.')} accept="image/jpeg,image/png,image/webp" onFile={choose}/>:<>
     <div className="photo-preview" ref={frame} style={{width:`min(100%, ${Math.max(1,560*image.width/image.height)}px)`}}><img ref={preview} src={image.url} alt={image.name} draggable="false" onLoad={()=>setLoaded(image.url)} style={{filter:`brightness(${options.brightness}%) contrast(${options.contrast}%)`}}/><div className="photo-crop" style={cropStyle} onPointerDown={e=>pointerDown(e,'move')} onPointerMove={pointerMove} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}><span className="photo-resize" onPointerDown={e=>pointerDown(e,'resize')} onPointerUp={()=>{drag.current=null;}} aria-hidden="true"/></div></div>
     <p className="photo-help">{t('Geser bingkai untuk memilih bagian foto. Tarik pojok kanan bawah untuk mengubah ukuran.')}</p>
     <details className="photo-crop-fields"><summary>{t('Posisi dan ukuran crop')}</summary><div className="photo-fields">{(['x','y','width','height'] as const).map((key,i)=><Field key={key} label={t(['X','Y','Lebar','Tinggi'][i]!)}><input type="number" min={key==='width'||key==='height'?32:0} value={Math.round(crop?.[key]??0)} onChange={e=>{if(!image||!crop)return;const value=Number(e.target.value)||0;const next={...crop,[key]:value};if(activeRatio&&key==='width')next.height=value/activeRatio;if(activeRatio&&key==='height')next.width=value*activeRatio;setCrop(constrainCrop(next,image.width,image.height,activeRatio));clearOutput();}}/></Field>)}</div></details>
     <div className="photo-meta"><span>{t('Foto asli')}: {image.width} × {image.height}</span>{outputSize&&<span>{t('Ukuran hasil')}: {outputSize.width} × {outputSize.height}</span>}</div>
     <figure className="photo-live"><figcaption>{lang==='en'?'Live result preview':'Pratinjau hasil langsung'}</figcaption><canvas ref={editedCanvas} role="img" aria-label={lang==='en'?'Edited photo':'Foto hasil edit'}/></figure>
     <button className="button primary" type="button" disabled={busy} onClick={()=>void process()}>{busy?t('Memproses foto…'):lang==='en'?'Process photo':'Proses foto'}</button>
    </>}
   </section>
  </div>
  {output&&<section className="card photo-result" aria-label={t('Hasil')}><img src={output.url} alt={lang==='en'?'Edited photo result':'Hasil foto yang sudah diedit'}/><div><h2>{t('Foto siap diunduh.')}</h2><p>{output.width} × {output.height} · {bytes(output.bytes,lang)}</p>{targetMissed&&<p className="notice">{t('Target tidak tercapai. Unduhan memakai hasil terkecil yang bisa dibuat dengan pengaturan ini.')}</p>}<a className="button primary" href={output.url} download={output.name}>{t('Unduh foto')}</a></div></section>}
 </div>;
}