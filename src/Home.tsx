import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db, type CV } from './db';
import { data, Icon, tools } from './toolkit';
import { localizedTool, useLanguage } from './language';

const en:Record<string,string>={
 'Buat CV, catat lamaran, dan siapkan dokumen karier dalam satu tempat.':'Build your CV, track applications, and prepare career documents in one place.',
 'MULAI DARI CV':'START WITH A CV','Siapkan CV untuk lamaranmu.':'Get your CV ready for your next application.',
 'Isi data diri, lihat hasilnya sebelum dicetak, lalu simpan sebagai PDF.':'Add your details, check how your CV will look, then save it as a PDF.',
 'Buka Pembuat CV':'Open CV Builder','CV terakhir':'Recent CVs','CV tanpa judul':'Untitled CV',
 'CV tidak bisa dimuat. Cek pengaturan data atau izinkan penyimpanan di browser.':'Your CVs could not be loaded. Check data settings or allow browser storage.',
 'Belum ada CV. Buat yang pertama atau buka kembali CV yang pernah kamu simpan.':'No CVs yet. Create your first one or reopen a CV you saved earlier.',
 'Buat CV pertama':'Create your first CV','Semua alat':'All tools',
 'Tidak perlu akun. Simpan cadangan agar data tidak hilang saat kamu berganti perangkat.':'No account needed. Save a backup so you can bring your work to another device.',
 'Cadangkan data':'Back up data',
};
export default function Home(){
 const {lang,t:translate}=useLanguage();
 const t=(s:string)=>lang==='en'?(en[s]??translate(s)):s;
 const [recent,setRecent]=useState<CV[]|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   let cancelled=false;
   const sub=liveQuery(()=>db.cvs.orderBy('updatedAt').reverse().limit(3).toArray()).subscribe({
     next:cvs=>{if(!cancelled){setRecent(cvs);setFailed(false);}},
     error:()=>{if(!cancelled){setFailed(true);setRecent(null);}},
   });
   return ()=>{cancelled=true;sub.unsubscribe();};
 },[]);
 return <div className="home-view">
   <div className="heading"><p className="eyebrow">{t('RUANG KERJA PRIBADI')}</p><h1>{t('Beranda')}</h1><p>{t('Buat CV, catat lamaran, dan siapkan dokumen karier dalam satu tempat.')}</p></div>
   <div className="home-intro">
     <section className="home-feature" aria-labelledby="home-feature-title">
       <div className="feature-copy"><p className="eyebrow">{t('MULAI DARI CV')}</p><h2 id="home-feature-title">{t('Siapkan CV untuk lamaranmu.')}</h2><p>{t('Isi data diri, lihat hasilnya sebelum dicetak, lalu simpan sebagai PDF.')}</p><Link className="button" to="/cv">{t('Buka Pembuat CV')} <Icon name="arrow" size={16}/></Link></div>
       <div className="feature-art" aria-hidden="true"><div className="art-back"/><div className="art-paper"><span className="art-initial"><Icon name="cv" size={25}/></span><i/><i/><i/><i/><i/></div></div>
     </section>
     <section className="card recent" aria-labelledby="recent-title"><div className="recent-head"><Icon name="cv"/><h2 id="recent-title">{t('CV terakhir')}</h2></div>
       {failed ? <p role="status">{t('CV tidak bisa dimuat. Cek pengaturan data atau izinkan penyimpanan di browser.')}</p> : recent===null ? <p role="status">{t('Memuat CV…')}</p> : recent.length ? <ul>{recent.map(cv=><li key={cv.id}><Link to={`/cv?id=${encodeURIComponent(cv.id)}`}><span>{cv.title.trim()||t('CV tanpa judul')}</span><Icon name="arrow" size={16}/></Link></li>)}</ul> : <><p>{t('Belum ada CV. Buat yang pertama atau buka kembali CV yang pernah kamu simpan.')}</p><Link className="text-action" to="/cv">{t('Buat CV pertama')} <Icon name="arrow" size={16}/></Link></>}
     </section>
   </div>
   <section className="home-tools" aria-labelledby="home-tools-title"><h2 id="home-tools-title">{t('Semua alat')}</h2><ul>{[...tools,data].map(tool=><li key={tool.href}><Link className="tool-card" to={tool.href}><span className="tool-symbol"><Icon name={tool.icon}/></span><span><strong>{tool.icon==='data'?t(tool.label):localizedTool(lang,tool.icon)}</strong><small>{t(tool.detail)}</small></span><span className="tool-arrow"><Icon name="arrow" size={17}/></span></Link></li>)}</ul></section>
   <aside className="local-note"><Icon name="lock" size={18}/><p>{t('Tidak perlu akun. Simpan cadangan agar data tidak hilang saat kamu berganti perangkat.')}</p><Link className="text-action" to="/data">{t('Cadangkan data')} <Icon name="arrow" size={15}/></Link></aside>
 </div>;
}
