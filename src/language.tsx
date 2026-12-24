import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

const english:Record<string,string> = {
  'Beranda':'Home','Pembuat CV':'CV Builder','Pelacak Lamaran':'Job Tracker','Alat PDF':'PDF Tools','Pengaturan data':'Data settings','Pengaturan Data':'Data settings',
  'Surat Lamaran':'Cover Letters','Photo Editor':'Photo Editor','Editor Foto':'Photo Editor','Sign':'Signature',
  'Buat surat lamaran atau balasan offering, lalu ekspor PDF atau Word.':'Create a cover letter or offer acceptance letter, then export to PDF or Word.',
  'Potong, perjelas, dan perkecil ukuran foto CV atau profil.':'Crop, sharpen, and resize photos for your CV or profile.',
  'Buat tanda tangan visual dan tempelkan ke dokumen.':'Create a visual signature and place it in your documents.',
  'CVs · ':'CVs · ',
  'RUANG KERJA PRIBADI':'YOUR WORKSPACE','RUANG KERJA':'WORKSPACE','Career Toolkit':'Career Toolkit','Halaman':'Page','Navigasi utama':'Main navigation','Bahasa antarmuka':'Interface language',
  'Buat CV, catat lamaran, dan siapkan dokumen karier dalam satu tempat.':'Build your CV, track applications, and prepare career documents in one place.',
  'MULAI DARI CV':'START WITH A CV','Siapkan CV untuk lamaranmu.':'Get your CV ready for your next application.',
  'Isi data diri, lihat hasilnya sebelum dicetak, lalu simpan sebagai PDF.':'Add your details, check how your CV will look, then save it as a PDF.',
  'Buka Pembuat CV':'Open CV Builder','CV terakhir':'Recent CVs','Memuat CV…':'Loading CVs…','CV tanpa judul':'Untitled CV',
  'CV tidak bisa dimuat. Cek pengaturan data atau izinkan penyimpanan di browser.':'Your CVs could not be loaded. Check data settings or allow browser storage.',
  'Belum ada CV. Buat yang pertama atau buka kembali CV yang pernah kamu simpan.':'No CVs yet. Create your first one or reopen a CV you saved earlier.',
  'Buat CV pertama':'Create your first CV','Semua alat':'All tools','Kembali ke ruang kerja.':'Back to your workspace.',
  'Pantau lowongan dan tahapan rekrutmen.':'Keep track of jobs and your application stages.','Gabung, pisahkan, dan kompres tanpa unggah.':'Merge, split, and compress without uploading.',
  'Tidak perlu akun. Simpan cadangan agar data tidak hilang saat kamu berganti perangkat.':'No account needed. Save a backup so you can bring your work to another device.',
  'Cadangkan data':'Back up data','Data disimpan di browser ini':'Data is saved in this browser','File dan data kerjamu tetap di browser ini.':'Your files and work stay in this browser.',
  'Kelola data':'Manage data','Cari alat':'Find a tool','Buka menu':'Open menu','Tutup menu':'Close menu','Lewati ke konten':'Skip to content',
  'Tema: ':'Theme: ','. Ganti ke ':'. Switch to ','Sistem':'System','Terang':'Light','Gelap':'Dark',
  'Bisa dipakai tanpa internet.':'Ready to use offline.','Ada versi baru. Tutup tab carkit, lalu buka kembali untuk memperbarui.':'A new version is available. Close the carkit tabs, then reopen the app to update.',
  'Memuat halaman…':'Loading page…','Halaman tidak ditemukan':'Page not found','Kembali ke beranda':'Back to home',
  'Cari nama atau fungsi alat':'Search by tool name or task','Misalnya: kompres PDF atau perjelas foto':'Try “compress PDF” or “enhance a photo”','Tutup pencarian':'Close search',
  'Tidak ada alat yang cocok.':'No matching tools.','Tidak ada hasil.':'No results.',' hasil. Pilihan: ':' results. Selected: ','↑ ↓ pilih':'↑ ↓ select','Enter buka':'Enter to open','Esc tutup':'Esc to close',
  'Pencarian gagal.':'Search failed.','Format atau versi cadangan tidak didukung.':'This backup format or version is not supported.','Cadangan memiliki ID duplikat.':'This backup contains duplicate IDs.',
  'Ada lamaran yang tertaut ke CV yang tidak tersedia.':'An application links to a CV that is missing.','Ada ID yang sudah tersimpan. Tidak ada data yang ditambahkan.':'Some IDs already exist. No data was added.',
  'CV Builder':'CV Builder','Job Tracker':'Job Tracker','PDF Tools':'PDF Tools','Data settings':'Data settings',
};
export type Language='id'|'en';
const LanguageContext=createContext<{lang:Language;setLang:(lang:Language)=>void}>({lang:'id',setLang:()=>{}});
const languageKey='carkit:bahasa',legacyLanguageKey='castud:bahasa';
function storedLanguage():Language{try{return (localStorage.getItem(languageKey)??localStorage.getItem(legacyLanguageKey))==='en'?'en':'id';}catch{return 'id';}}
function initial():Language{return storedLanguage();}
export function LanguageProvider({children}:{children:ReactNode}){
  const [lang,update]=useState<Language>(initial);
  const value=useMemo(()=>({lang,setLang:(next:Language)=>{
    if(next!=='id'&&next!=='en')return;
    update(next);try{localStorage.setItem(languageKey,next);}catch{/* session preference */}
  }}),[lang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export function useLanguage(){
  const {lang,setLang}=useContext(LanguageContext);
  return {lang,setLang,t:(indonesian:string)=>lang==='en'?(english[indonesian]??indonesian):indonesian};
}
/** Current shell language for generated reports, without copying a stale preference into a feature. */
export function currentLanguage():Language{
  return storedLanguage();
}
export const toolLabels={cv:'Pembuat CV',jobs:'Pelacak Lamaran',letter:'Surat Lamaran',photo:'Editor Foto',sign:'Sign',pdf:'Alat PDF'} as const;
export function localizedTool(lang:Language,key:keyof typeof toolLabels){const label=toolLabels[key];return lang==='en'?english[label]!:label;}
