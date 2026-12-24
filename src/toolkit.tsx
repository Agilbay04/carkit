const paths = {
 home:'M3 10l9-7 9 7v10H3z M9 20v-6h6v6',
 cv:'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7m-7 4h7',
 jobs:'M3 7h18v13H3z M8 7V4h8v3 M3 11l9 3 9-3',
 pdf:'M8 5V3h12v14h-2 M4 7h12v14H4z M7 11h6m-6 4h6',
 photo:'M3 5h18v15H3z M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M3 17l5-5 4 4 3-3 6 5',
 letter:'M5 3h14v18H5z M8 7h8m-8 4h8m-8 4h5',
 sign:'M3 18c4-8 5-8 5-3s4 4 6-1 4-7 4-2 3 6 3 6 M3 21h18',
 data:'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0z M4 6c0 4 16 4 16 0 M4 12c0 4 16 4 16 0',
 search:'M15.5 15.5l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',arrow:'M5 12h14m-6-6 6 6-6 6',
 download:'M12 3v12m-4-4 4 4 4-4 M4 16v5h16v-5',sidebar:'M3 4h18v16H3z M9 4v16',
 grip:'M9 5h.01 M15 5h.01 M9 12h.01 M15 12h.01 M9 19h.01 M15 19h.01',
 more:'M5 12h.01 M12 12h.01 M19 12h.01',
 trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
 lock:'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',close:'M6 6l12 12M18 6 6 18',menu:'M4 6h16M4 12h16M4 18h16',
 monitor:'M3 4h18v13H3z M12 17v4m-4 0h8',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',moon:'M20.5 15A8.5 8.5 0 0 1 9 3.5 8.5 8.5 0 1 0 20.5 15z',
} as const;
export type IconName = keyof typeof paths;
export function Icon({name,size=20}:{name:IconName;size?:number}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-icon={name}><path d={paths[name]}/></svg>;}
export const tools = [
 {href:'/lamaran',icon:'jobs',label:'Pelacak Lamaran',detail:'Pantau lowongan dan tahapan rekrutmen.',keywords:'pekerjaan karier tracker kanban tabel'},
 {href:'/cv',icon:'cv',label:'Pembuat CV',detail:'Buat CV, cek hasil cetaknya, lalu simpan sebagai PDF.',keywords:'resume ats karier cetak'},
 {href:'/surat',icon:'letter',label:'Surat Lamaran',detail:'Buat surat lamaran atau balasan offering, lalu ekspor PDF atau Word.',keywords:'cover letter offering docx lamaran kerja'},
 {href:'/photo',icon:'photo',label:'Editor Foto',detail:'Potong, perjelas, dan perkecil ukuran foto CV atau profil.',keywords:'crop gambar kompres foto brightness contrast sharpen'},
 {href:'/sign',icon:'sign',label:'Sign',detail:'Buat tanda tangan visual dan tempelkan ke dokumen.',keywords:'signature tanda tangan png draw tempel dokumen'},
 {href:'/pdf',icon:'pdf',label:'Alat PDF',detail:'Gabung, pisahkan, dan kompres tanpa unggah.',keywords:'merge split kompres dokumen'},
] as const;
export const home={href:'/',icon:'home',label:'Beranda',detail:'Kembali ke ruang kerja.',keywords:'home dashboard'} as const;
export const data={href:'/data',icon:'data',label:'Pengaturan Data',detail:'Unduh cadangan atau pulihkan data yang tersimpan.',keywords:'backup restore privasi reset'} as const;
export const destinations=[home,...tools,data];