import { useId, useRef, useState, type ReactNode } from 'react';

export function FileDrop({label,hint,accept,onFile,onFiles,disabled}: {label:string;hint?:string;accept:string;onFile?:(file:File)=>void;onFiles?:(files:File[])=>void;disabled?:boolean}) {
  const input=useRef<HTMLInputElement>(null), [drag,setDrag]=useState(false);
  const deliver=(files:File[])=>{if(disabled||!files.length)return;if(onFiles)onFiles(files);else onFile?.(files[0]!);};
  return <div onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);e.stopPropagation();deliver(Array.from(e.dataTransfer.files));}}>
    <button type="button" className="editor-drop" disabled={disabled} data-drag={drag} onClick={()=>input.current?.click()}><strong>{label}</strong>{hint&&<small>{hint}</small>}</button>
    <input ref={input} aria-label={label} hidden type="file" disabled={disabled} multiple={!!onFiles} accept={accept} onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value='';deliver(files);}}/>
  </div>;
}
import { useLanguage } from './language';
import type { DocumentStyle } from './db';
import './editor-ui.css';

export const fonts = {
  sans: { label: 'Arial', css: 'Arial, Liberation Sans, sans-serif', word: 'Arial' },
  serif: { label: 'Times New Roman', css: 'Times New Roman, Liberation Serif, serif', word: 'Times New Roman' },
  mono: { label: 'Courier New', css: 'Courier New, Liberation Mono, monospace', word: 'Courier New' },
  georgia: { label: 'Georgia', css: 'Georgia, Liberation Serif, serif', word: 'Georgia' },
  verdana: { label: 'Verdana', css: 'Verdana, DejaVu Sans, sans-serif', word: 'Verdana' },
  calibri: { label: 'Calibri', css: 'Calibri, Carlito, sans-serif', word: 'Calibri' },
};
export function Field({ label, children, hint, id, className='' }: {label:string;children:ReactNode;hint?:string;id?:string;className?:string}) {
  return <div className={`editor-field ${className}`}>{id ? <label htmlFor={id}>{label}</label> : <label>{label}{children}</label>}{id&&children}{hint&&<small id={id?`${id}-hint`:undefined}>{hint}</small>}</div>;
}
export function DocumentOptions({kind, value, onChange}: {kind:'cv'|'letter';value?:DocumentStyle;onChange:(style:DocumentStyle)=>void}) {
  const {lang}=useLanguage(), en=lang==='en', id=useId();
  const style=value??{theme:'classic',font:kind==='cv'?'sans':'serif'};
  return <div className="editor-grid">
    <Field id={`${id}-theme`} label={en?'Document layout':'Tata letak dokumen'}>
      <select id={`${id}-theme`} value={style.theme} onChange={e=>onChange({...style,theme:e.target.value as DocumentStyle['theme']})}>
        <option value="classic">{en?'Classic':'Klasik'}</option><option value="modern">{kind==='cv'?(en?'Ruled sections':'Garis antarbagian'):(en?'Centered letterhead':'Kepala surat tengah')}</option><option value="compact">{en?'Compact':'Ringkas'}</option>
      </select>
    </Field>
    <Field id={`${id}-font`} label={en?'Document font':'Font dokumen'}>
      <select id={`${id}-font`} value={style.font} onChange={e=>onChange({...style,font:e.target.value as DocumentStyle['font']})}>{(kind==='cv'?['sans','georgia','verdana','calibri'] as const:['serif','sans','mono'] as const).map(key=><option key={key} value={key}>{fonts[key].label}</option>)}</select>
    </Field>
  </div>;
}