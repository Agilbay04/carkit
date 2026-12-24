import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { destinations, Icon } from './toolkit';
import { useLanguage } from './language';

export default function ToolLauncher(){
 const {t}=useLanguage();
 const dialog=useRef<HTMLDialogElement>(null);
 const input=useRef<HTMLInputElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const returnTo=useRef<HTMLElement|null>(null);
 const [query,setQuery]=useState('');
 const [index,setIndex]=useState(0);
 const navigate=useNavigate();
 const tokens=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const results=destinations.filter(item=>tokens.every(token=>`${t(item.label)} ${t(item.detail)} ${item.keywords}`.toLocaleLowerCase().includes(token)));
 const selected=results[Math.min(index,results.length-1)];
 function open(){
   if(!dialog.current||dialog.current.open||document.querySelector('dialog[open]'))return;
   returnTo.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
   setQuery('');setIndex(0);dialog.current.showModal();input.current?.focus();
 }
 function close(){dialog.current?.close();(returnTo.current?.isConnected?returnTo.current:trigger.current)?.focus({preventScroll:true});}
 function choose(href:string){close();void navigate(href);}
 useEffect(()=>{
   function shortcut(event:KeyboardEvent){
     if(event.defaultPrevented||event.repeat||!(event.metaKey||event.ctrlKey)||event.altKey||event.key.toLowerCase()!=='k'||document.querySelector('dialog[open]'))return;
     event.preventDefault();open();
   }
   function escape(event:KeyboardEvent){if(!dialog.current?.open||event.isComposing||event.key!=='Escape')return;event.preventDefault();event.stopPropagation();close();}
   document.addEventListener('keydown',shortcut);document.addEventListener('keydown',escape,true);
   return ()=>{document.removeEventListener('keydown',shortcut);document.removeEventListener('keydown',escape,true);};
 },[]);
 return <>
   <button className="launcher-trigger" type="button" ref={trigger} aria-label={t('Cari alat')} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={open}><Icon name="search" size={18}/><span>{t('Cari alat')}</span><kbd>Ctrl / ⌘ K</kbd></button>
   <dialog ref={dialog} className="launcher" aria-labelledby="launcher-title" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target===event.currentTarget)close();}}>
     <div className="launcher-panel">
       <header><h2 id="launcher-title">{t('Cari alat')}</h2><button type="button" className="launcher-close" aria-label={t('Tutup pencarian')} onClick={()=>close()}><Icon name="close" size={18}/></button></header>
       <div className="launcher-input"><Icon name="search"/><input ref={input} type="search" aria-label={t('Cari nama atau fungsi alat')} placeholder={t('Misalnya: kompres PDF atau perjelas foto')} value={query} onChange={event=>{setQuery(event.target.value);setIndex(0);}} onKeyDown={event=>{
         if(event.nativeEvent.isComposing||!results.length)return;
         if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setIndex(i=>(Math.min(i,results.length-1)+(event.key==='ArrowDown'?1:results.length-1))%results.length);}
         if(event.key==='Enter'&&selected){event.preventDefault();choose(selected.href);}
       }}/></div>
       <span className="sr-only" aria-live="polite">{selected?`${results.length}${t(' hasil. Pilihan: ')}${t(selected.label)}.`:t('Tidak ada hasil.')}</span>
       {results.length?<ul className="launcher-results">{results.map((item,i)=><li key={item.href}><button type="button" data-selected={i===Math.min(index,results.length-1)} onPointerEnter={()=>setIndex(i)} onFocus={()=>setIndex(i)} onClick={()=>choose(item.href)}><Icon name={item.icon}/><span><strong>{t(item.label)}</strong><small>{t(item.detail)}</small></span><Icon name="arrow" size={16}/></button></li>)}</ul>:<p className="launcher-empty">{t('Tidak ada alat yang cocok.')}</p>}
       <footer>{t('↑ ↓ pilih')}<span>{t('Enter buka')}</span><span>{t('Esc tutup')}</span></footer>
     </div>
   </dialog>
 </>;
}
