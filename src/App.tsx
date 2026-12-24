import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation, Link } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { destinations, Icon } from './toolkit';
import ToolLauncher from './ToolLauncher';
import { useLanguage } from './language';
const Home = lazy(() => import('./Home'));
const DataSettings = lazy(() => import('./DataSettings'));
const CVPage = lazy(() => import('./features/cv/CVPage'));
const JobsPage = lazy(() => import('./features/jobs/JobsPage'));
const PdfPage = lazy(() => import('./features/pdf/PdfPage'));
const PhotoPage = lazy(() => import('./features/photo/PhotoPage'));
const LetterPage = lazy(() => import('./features/letter/LetterPage'));
const SignPage = lazy(() => import('./features/sign/SignPage'));
const modes = ['Sistem','Terang','Gelap'] as const;
type Mode = typeof modes[number];
const themeKey = 'carkit:tema';
const legacyThemeKey = 'castud:tema';
const modeIcon = {Sistem:'monitor',Terang:'sun',Gelap:'moon'} as const;
declare global {interface Window {carkitTheme:{getMode:()=>Mode;setMode:(mode:Mode)=>void};castudTheme?:{getMode:()=>Mode;setMode:(mode:Mode)=>void}}}
function startMode():Mode { try{return modes.find(x=>x===(localStorage.getItem(themeKey)??localStorage.getItem(legacyThemeKey)))??'Sistem';}catch{return 'Sistem';} }

export default function App() {
  const [mode,setMode]=useState<Mode>(startMode);
  const [menuOpen,setMenuOpen]=useState(false);
  const menuButton=useRef<HTMLButtonElement>(null);
  const {lang,setLang,t}=useLanguage();
  const {pathname}=useLocation();
  const active=destinations.find(item=>item.href===pathname);
  const {offlineReady:[ready],needRefresh:[update]}=useRegisterSW();
  useEffect(()=>{
    document.documentElement.lang=lang;
    const labels={'/':'Beranda','/cv':'Pembuat CV','/lamaran':'Pelacak Lamaran','/surat':'Surat Lamaran','/photo':'Editor Foto','/sign':'Sign','/pdf':'Alat PDF','/data':'Pengaturan Data'};
    const page=(labels as Record<string,string>)[pathname]??'Halaman';
    document.title=`${t(page)} · carkit`;
  },[lang,pathname,t]);
  useEffect(()=>{
    const media=matchMedia('(prefers-color-scheme: dark)');
    const apply=()=>{document.documentElement.dataset.theme=(mode==='Gelap'||mode==='Sistem'&&media.matches)?'dark':'light';};
    (window.carkitTheme??window.castudTheme)?.setMode(mode);
    apply(); media.addEventListener('change',apply); return ()=>media.removeEventListener('change',apply);
  },[mode]);
  useEffect(()=>{
    if(!menuOpen)return;
    function key(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();setMenuOpen(false);menuButton.current?.focus();}}    function outside(event:PointerEvent){if(event.target instanceof Element&&!event.target.closest('.rail'))setMenuOpen(false);}
    const media=matchMedia('(max-width: 50rem)');const resize=()=>{if(!media.matches)setMenuOpen(false);};
    document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside);media.addEventListener('change',resize);
    return ()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside);media.removeEventListener('change',resize);};
  },[menuOpen]);
  function cycleMode(){
    const next=modes[(modes.indexOf(mode)+1)%modes.length]!;
    setMode(next);
    if(window.carkitTheme??window.castudTheme)(window.carkitTheme??window.castudTheme)!.setMode(next);
    else try{localStorage.setItem(themeKey,next);}catch{/* preference stays in memory */}
  }
  const [mini,setMini]=useState(()=>{try{return localStorage.getItem('carkit:sidebar')==='compact';}catch{return false;}});
  const sidebarLabel=lang==='en'?(mini?'Expand sidebar':'Collapse sidebar'):(mini?'Lebarkan sidebar':'Ringkas sidebar');
  const themeLabel=`${t('Tema: ')}${t(mode)}${t('. Ganti ke ')}${t(modes[(modes.indexOf(mode)+1)%modes.length]!)}`;
  return <div className={`shell${menuOpen?' menu-open':''}${mini?' sidebar-mini':''}`}>
    <a className="skip" href="#content" onClick={event=>{event.preventDefault();document.getElementById('content')?.focus();}}>{t('Lewati ke konten')}</a>
    <aside className="rail">
      <div className="rail-top">
        <Link to="/" className="wordmark" aria-label={`carkit — ${t('Beranda')}`} onClick={()=>setMenuOpen(false)}><img src={`${import.meta.env.BASE_URL}icon.svg`} width="38" height="38" alt=""/><span><strong>carkit</strong><small>{t('Career Toolkit')}</small></span></Link>
        <button className="mobile-menu icon-button" ref={menuButton} type="button" aria-label={menuOpen?t('Tutup menu'):t('Buka menu')} aria-expanded={menuOpen} aria-controls="workspace-navigation" onClick={()=>setMenuOpen(!menuOpen)}><Icon name={menuOpen?'close':'menu'}/></button>
      </div>
      <p className="rail-label">{t('RUANG KERJA')}</p>
      <nav id="workspace-navigation" aria-label={t('Navigasi utama')}>{destinations.map(item=><NavLink key={item.href} to={item.href} end title={t(item.label)} aria-label={t(item.label)} onClick={()=>setMenuOpen(false)}><Icon name={item.icon} size={18}/><span>{t(item.label)}</span></NavLink>)}</nav>
      <div className="rail-note"><Icon name="lock" size={17}/><span>{t('Data disimpan di browser ini')}</span></div>
    </aside>
    <div className="workspace">
      <header className="toolbar"><div className="breadcrumb"><button className="icon-button sidebar-toggle" type="button" title={sidebarLabel} aria-label={sidebarLabel} aria-expanded={!mini} aria-controls="workspace-navigation" onClick={()=>{setMini(!mini);try{localStorage.setItem('carkit:sidebar',mini?'full':'compact');}catch{/* session only */}}}><Icon name="sidebar" size={18}/></button><strong>{t(active?.label??'Halaman')}</strong></div><div className="toolbar-actions"><ToolLauncher/><div className="language-switch" role="group" aria-label={t('Bahasa antarmuka')}><button type="button" lang="id" aria-label="Bahasa Indonesia" aria-pressed={lang==='id'} onClick={()=>setLang('id')}>ID</button><button type="button" lang="en" aria-label="English" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button></div><button className="theme-control icon-button" type="button" aria-label={themeLabel} title={themeLabel} onClick={cycleMode}><Icon name={modeIcon[mode]}/></button></div></header>
      <main id="content" tabIndex={-1}>
        {ready && <p className="offline-pill" role="status"><i aria-hidden="true"/> {t('Bisa dipakai tanpa internet.')}</p>}
        {update && <p className="notice" role="status">{t('Ada versi baru. Tutup tab carkit, lalu buka kembali untuk memperbarui.')}</p>}
        <Suspense fallback={<p role="status">{t('Memuat halaman…')}</p>}>
          <Routes><Route path="/" element={<Home/>}/><Route path="/cv" element={<CVPage/>}/><Route path="/lamaran" element={<JobsPage/>}/><Route path="/surat" element={<LetterPage/>}/><Route path="/photo" element={<PhotoPage/>}/><Route path="/sign" element={<SignPage/>}/><Route path="/pdf" element={<PdfPage/>}/><Route path="/data" element={<DataSettings/>}/><Route path="*" element={<><h1>{t('Halaman tidak ditemukan')}</h1><Link to="/">{t('Kembali ke beranda')}</Link></>}/></Routes>
        </Suspense>
      </main>
      <footer className="site-footer"><div className="footer-inner"><div className="footer-copy"><strong>carkit</strong><span>© {new Date().getFullYear()} · Agil</span></div><p>{t('File dan data kerjamu tetap di browser ini.')}</p><div className="footer-links"><Link to="/data">{t('Kelola data')}</Link><button type="button" className="footer-search" onClick={()=>document.querySelector<HTMLButtonElement>('.launcher-trigger')?.click()}>{t('Cari alat')} <Icon name="search" size={15}/></button></div></div></footer>
    </div>
  </div>;
}