import { ConfirmDialog } from '../../ConfirmDialog';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { liveQuery } from 'dexie';
import { db, type CV } from '../../db';
import CVForm from './CVForm';
import { DocumentLibrary } from '../../DocumentLibrary';
import { Icon } from '../../toolkit';
import { DocumentOptions } from '../../DocumentStyle';
import CVPreview from './CVPreview';
import { createAutosave } from './autosave';
import { createCV, deleteCV, duplicateCV, writeCV } from './repository';
import { useCVLanguage, type CVT } from './cv-locale';
import { cvErrorMessage, cvDocumentCount, formatCVUpdatedAt, linkedApplicationCount, type CVKey } from './cv-text';
import { cvErrorCode } from './errors.js';
import './cv.css';

const LIST = '/cv';
const editorPath = (id: string) => `${LIST}?id=${encodeURIComponent(id)}`;
// Only a blank title is generated. Any stored title, including a legacy default, remains user content.
const titleOf = (cv: CV, t: CVT) => cv.title.trim() || t('CV tanpa judul');

function Library() {
  const { lang, t } = useCVLanguage();
  const [records, setRecords] = useState<CV[]>();
  const [readError, setReadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const subscription = liveQuery(() => db.cvs.orderBy('updatedAt').reverse().toArray()).subscribe({
      next: next => { setRecords(next); setReadError(false); },
      error: () => setReadError(true),
    });
    return () => subscription.unsubscribe();
  }, [retry]);

  async function create() {
    setCreating(true);
    setCreateError(false);
    try {
      const cv = await createCV(db);
      await navigate(editorPath(cv.id));
    } catch {
      setCreateError(true);
    } finally {
      setCreating(false);
    }
  }

  return <>
    <div className="carkit-cv-top">
      <div><p className="eyebrow">{t('KARIER / DOKUMEN')}</p><h1>{t('Pembuat CV')}</h1><p>{t('Susun CV, lihat hasilnya langsung, lalu cetak atau simpan sebagai PDF.')}</p></div>
      <button type="button" className="button primary" disabled={creating} aria-busy={creating} onClick={() => void create()}>{creating ? t('Membuat CV…') : t('Buat CV')}</button>
    </div>
    {createError && <p className="notice error" role="alert">{t('CV gagal dibuat. Periksa izin dan ruang penyimpanan browser, lalu coba lagi.')}</p>}
    <DocumentLibrary documents={records?.map(cv=>({...cv,title:titleOf(cv,t)}))??[]} kind="cv" icon={null} formatDate={formatCVUpdatedAt}
     error={readError?<div className="carkit-cv-library-state"><p role="alert">{t('Daftar CV gagal dimuat. Periksa izin dan ruang penyimpanan browser, lalu coba lagi.')}</p><button className="button" type="button" onClick={()=>{setReadError(false);setRecords(undefined);setRetry(n=>n+1);}}>{t('Coba lagi')}</button></div>:!records?<p className="carkit-cv-library-state" role="status">{t('Memuat dokumen…')}</p>:undefined}
     empty={<strong>{t('Belum ada CV')}</strong>}
     remove={ids=>db.transaction('rw',db.cvs,db.applications,async()=>{await db.applications.where('cvId').anyOf(ids).modify(job=>{delete job.cvId;job.updatedAt=Date.now();});await db.cvs.bulkDelete(ids);})}>
     {page=><ul>{page.map(cv=><li key={cv.id} data-selected={cv.checked}>
      <label className="document-check document-row-check"><input type="checkbox" checked={cv.checked} onChange={e=>cv.toggle(e.target.checked)} aria-label={`${lang==='id'?'Pilih CV':'Select CV'}: ${cv.title}`}/></label>
      <Link className="document-row-open" to={editorPath(cv.id)}><span className="carkit-cv-file-mark" aria-hidden="true">CV</span><span><strong>{cv.title}</strong><small>{t('Diperbarui')} <time dateTime={new Date(cv.updatedAt).toISOString()}>{formatCVUpdatedAt(cv.updatedAt,lang)}</time></small></span><span aria-hidden="true">↗</span></Link>
      <button className="document-delete" type="button" aria-label={`${lang==='id'?'Hapus CV':'Delete CV'}: ${cv.title}`} onClick={cv.confirm}><Icon name="trash" size={18}/></button>
     </li>)}</ul>}
    </DocumentLibrary>
  </>;
}

type Notice = { key: CVKey; cause?: unknown; storageHelp: boolean };

function Editor({ initial }: { initial: CV }) {
  const { lang, t } = useCVLanguage();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(initial);
  const latest = useRef(initial);
  const saved = useRef(initial);
  const [save] = useState(() => createAutosave<CV>(async value => {
    await writeCV(value, db);
    saved.current = value;
  }));
  const status = useSyncExternalStore(save.subscribe, save.getStatus);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const [message, setMessage] = useState<Notice>();
  const [deletion, setDeletion] = useState<number>();
  const warning = useRef<HTMLDivElement>(null);
  const savedBlocker = useBlocker(useCallback(({ currentLocation, nextLocation }) =>
    save.hasPending() && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search), [save]));
  const blocker = savedBlocker.state === 'blocked' ? savedBlocker : undefined;

  useEffect(() => {
    if (!blocker) return;
    let current = true;
    void save.flush().then(ok => {
      if (!current) return;
      if (ok) blocker.proceed();
    });
    return () => { current = false; };
  }, [blocker, save]);

  useEffect(() => {
    if (!blocker || status.kind !== 'error') return;
    warning.current?.focus();
  }, [blocker, status.kind]);

  useEffect(() => {
    if (status.kind === 'saved') return;
    const unload = (event: BeforeUnloadEvent) => {
      if (!save.hasPending()) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [status.kind, save]);

  function change(update: (cv: CV) => CV) {
    if (working.current || blocker) return;
    const next = update(latest.current);
    latest.current = next;
    setDraft(next);
    save.stage(next);
  }

  const action = useCallback(async (run: () => void | Promise<void>, error: CVKey, needsSave = true, storageHelp = true) => {
    if (working.current || blocker) return;
    working.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      if (!needsSave || await save.flush()) await run();
    } catch (cause) {
      setMessage({ key: error, cause, storageHelp });
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, [blocker, save]);

  const print = useCallback(() => action(() => window.print(), 'Dialog cetak tidak bisa dibuka. Periksa pengaturan cetak browser, lalu coba lagi.', true, false), [action]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        void print();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [print]);

  function discard() {
    if (!save.discard()) return;
    latest.current = saved.current;
    setDraft(saved.current);
  }

  const statusText = status.kind === 'saving' ? t('Menyimpan…') : status.kind === 'saved' ? t('Tersimpan') : t('Gagal menyimpan');
  const noticeText = message
    ? message.cause && cvErrorCode(message.cause)
      ? cvErrorMessage(message.cause, lang)
      : `${t(message.key)}${message.storageHelp ? ` ${t('Periksa izin dan ruang penyimpanan browser, lalu coba lagi.')}` : ''}`
    : '';

  return <>
    <div className="carkit-cv-top carkit-cv-chrome">
      <div><Link className="carkit-cv-back" to={LIST}>{t('← Semua CV')}</Link><h1>{titleOf(draft, t)}</h1>
        <p className="carkit-cv-status" role="status" data-status={status.kind} aria-atomic="true">{statusText}</p>
      </div>
      <div className="carkit-cv-actions">
        <button type="button" className="button" disabled={busy || !!blocker || deletion !== undefined} aria-busy={busy} onClick={() => void action(async () => {
          const copy = await duplicateCV(draft.id, db, { untitledTitle: t('CV tanpa judul'), copySuffix: t(' (salinan)') });
          await navigate(editorPath(copy.id));
        }, 'CV gagal diduplikat.')}>{t('Duplikat')}</button>
        <button type="button" className="button primary" disabled={busy || !!blocker || deletion !== undefined} aria-busy={busy} onClick={() => void print()}>{t('Cetak / Simpan PDF')}</button>
      </div>
    </div>
    {message && <p className="notice error carkit-cv-chrome" role="alert">{noticeText}</p>}
    {status.kind === 'error' && <div className="notice error carkit-cv-chrome" tabIndex={-1} ref={warning}>
      <p role="alert">{cvErrorMessage(status.message, lang)}</p>
      {blocker && <p>{t('CV belum tersimpan. Coba simpan kembali, tetap di editor, atau tinggalkan perubahan yang belum tersimpan.')}</p>}
      <div className="carkit-cv-actions">
        <button type="button" className="button" disabled={busy} onClick={() => {
          void save.flush().then(ok => { if (ok && blocker) blocker.proceed(); });
        }}>{t('Coba simpan lagi')}</button>
        {blocker ? <>
          <button type="button" className="button" onClick={blocker.reset}>{t('Tetap di editor')}</button>
          <button type="button" className="button danger" onClick={() => { discard(); blocker.proceed(); }}>{t('Keluar tanpa menyimpan')}</button>
        </> : <button type="button" className="button danger" onClick={discard}>{t('Buang perubahan belum tersimpan')}</button>}
      </div>
    </div>}
    <div className="carkit-cv-switch carkit-cv-chrome" role="group" aria-label={t('Panel CV')}>
      <button type="button" className="button" aria-pressed={mode === 'edit'} onClick={() => setMode('edit')}>{t('Edit')}</button>
      <button type="button" className="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>{t('Pratinjau')}</button>
    </div>
    <div className="carkit-cv-workbench" data-mode={mode}>
      <div className="carkit-cv-editor">
        <div className="carkit-cv-panel-head"><h2>{t('Isi CV')}</h2><span>{t('Disimpan otomatis')}</span></div>
        <fieldset className="editor-options carkit-cv-chrome" disabled={busy || !!blocker || deletion !== undefined}><DocumentOptions kind="cv" value={draft.style} onChange={style=>change(cv=>({...cv,style}))}/></fieldset>
        <CVForm cv={draft} change={change} disabled={busy || !!blocker || deletion !== undefined} />
        <section className="carkit-cv-delete" aria-label={t('Penghapusan dokumen')}>
          <button type="button" className="button danger" disabled={busy || !!blocker} onClick={() => void action(async () => {
            setDeletion(await db.applications.where('cvId').equals(draft.id).count());
          }, 'Jumlah lamaran tertaut gagal dimuat.', false)}>{t('Hapus CV')}</button>{deletion!==undefined&&<ConfirmDialog title={t('Penghapusan dokumen')} cancel={()=>setDeletion(undefined)} busy={busy} actions={<>
              <button type="button" className="button" disabled={busy} onClick={() => setDeletion(undefined)}>{t('Batal')}</button>
              <button type="button" className="button danger" disabled={busy} onClick={() => void action(async () => {
                await save.flush(); // Settle any active save before the atomic delete.
                const result = await deleteCV(draft.id, deletion, db);
                if (!result.deleted) {
                  setDeletion(result.count);
                  setMessage({ key: 'Jumlah lamaran tertaut berubah. Periksa jumlahnya dan konfirmasi lagi.', storageHelp: false });
                  return;
                }
                save.discard();
                await navigate(LIST, { replace: true });
              }, 'CV gagal dihapus.', false)}>{t('Hapus permanen')}</button>
          </>}><p><strong>{linkedApplicationCount(lang, deletion)}</strong> {t('CV akan dihapus permanen. Lamaran akan tetap ada tanpa tautan ke CV ini.')}</p>{message&&<p role="alert">{t(message.key)}</p>}</ConfirmDialog>}
        </section>
      </div>
      <section className="carkit-cv-preview" aria-labelledby="carkit-cv-preview-heading" aria-describedby="carkit-cv-preview-help">
        <div className="carkit-cv-panel-head carkit-cv-chrome"><div><h2 id="carkit-cv-preview-heading">{t('Pratinjau langsung')}</h2>
          <p className="carkit-cv-preview-help" id="carkit-cv-preview-help">{t('Ini adalah tampilan CV yang akan dicetak. Mengganti bahasa antarmuka tidak mengubah tulisanmu.')}</p>
        </div><span className="chip">{t('A4 · 210 × 297 mm')}</span></div>
        <div className="carkit-cv-stage"><CVPreview cv={draft} /></div>
      </section>
    </div>
  </>;
}

function Selected({ id }: { id: string }) {
  const { t } = useCVLanguage();
  const [record, setRecord] = useState<CV | null>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    void db.cvs.get(id).then(cv => { if (current) setRecord(cv ?? null); }, () => { if (current) setError(true); });
    return () => { current = false; };
  }, [id, retry]);
  if (error) return <><h1>{t('CV gagal dimuat')}</h1><p role="alert">{t('Periksa izin dan ruang penyimpanan browser, lalu coba lagi.')}</p><div className="carkit-cv-actions">
    <Link className="button" to={LIST}>{t('Semua CV')}</Link><button type="button" className="button" onClick={() => { setError(false); setRecord(undefined); setRetry(n => n + 1); }}>{t('Coba lagi')}</button>
  </div></>;
  if (record === undefined) return <p role="status">{t('Memuat CV…')}</p>;
  if (record === null) return <><h1>{t('CV tidak ditemukan')}</h1><p>{t('Dokumen mungkin sudah dihapus atau tidak tersimpan di browser ini.')}</p><Link className="button" to={LIST}>{t('Semua CV')}</Link></>;
  return <Editor initial={record} />;
}

export default function CVPage() {
  const [params] = useSearchParams();
  const id = params.get('id');
  return <div className="carkit-cv">{id ? <Selected key={id} id={id} /> : <Library />}</div>;
}