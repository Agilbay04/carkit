import {ConfirmDialog} from '../../ConfirmDialog';
import { liveQuery } from 'dexie';
import { useEffect, useMemo, useRef, useState } from 'react';
import { db, type Application } from '../../db';
import JobEditor, { type EditorState } from './JobEditor';
import JobsBoard from './JobsBoard';
import JobsTable from './JobsTable';
import { deleteJob, isJobStatus, JOB_STATUSES, JobInputError, jobInputErrorMessage, jobStatusLabels, loadJobs, moveJob, saveJob, type JobDraft, type JobMessage, type JobStatus } from './jobs-data';
import { useJobsText } from './jobs-locale';
import type { JobsKey } from './jobs-text';
import { filterJobs, jobMetrics, jobsCsv, type JobFilter } from './jobs-view';
import './jobs.css';

const noJobs: Application[] = [];

export default function JobsPage() {
  const { lang, t } = useJobsText();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadJobs>>>();
  const [readError, setReadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<JobFilter>('all');
  const [view, setView] = useState<'table' | 'board'>('table');
  const [editor, setEditor] = useState<EditorState>();
  // Feedback is kept as dictionary keys (or a structured notice) so a language switch re-renders it in place.
  const [deleteTarget, setDeleteTarget] = useState<Application>();
  const [deleteError, setDeleteError] = useState<JobMessage>();
  const [editorError, setEditorError] = useState<JobMessage>();
  const [error, setError] = useState<JobsKey>();
  const [message, setMessage] = useState<JobsKey>();
  const [notice, setNotice] = useState<{ kind: 'moved'; job: Application; next: JobStatus } | { kind: 'csv'; count: number }>();
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const subscription = liveQuery(() => loadJobs(db)).subscribe({
      next: result => { setData(result); setReadError(false); },
      error: () => { setData(undefined); setReadError(true); },
    });
    return () => subscription.unsubscribe();
  }, [retry]);

  const jobs = data?.jobs ?? noJobs;
  const shown = useMemo(() => filterJobs(jobs, query, status), [jobs, query, status]);
  const metrics = useMemo(() => jobMetrics(jobs), [jobs]);
  const statusLabels = useMemo(() => jobStatusLabels(lang), [lang]);
  const untitledCv = t('CV tanpa judul');
  const letterTitles=useMemo(()=>new Map(data?.letters.map(letter=>[letter.id,letter.title])),[data?.letters]);
  const cvTitles = useMemo(() => new Map(data?.cvs.map(cv => [cv.id, cv.title || untitledCv])), [data?.cvs, untitledCv]);
  const filtered = status !== 'all' || Boolean(query.trim());
  const countText = filtered ? t.fill('{shown} dari {total} lamaran', { shown: shown.length, total: jobs.length }) : t.fill('{count} lamaran', { count: jobs.length });
  const feedback = message ? t(message) : notice?.kind === 'moved'
    ? t.fill('Status {position} di {company} diubah menjadi {status}.', { position: notice.job.position, company: notice.job.company, status: statusLabels[notice.next] })
    : notice?.kind === 'csv' ? t.fill('CSV disiapkan: {count} lamaran.', { count: notice.count }) : '';

  function openEditor(next: EditorState) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditorError(undefined);
    setEditor(next);
  }
  function closeEditor(usePrimary = false) {
    setEditor(undefined);
    const previous = opener.current;
    requestAnimationFrame(() => {
      (usePrimary || !previous?.isConnected ? addButton.current : previous)?.focus();
    });
  }
  async function write(action: () => Promise<unknown>, success: JobsKey, report: (next: JobMessage | undefined) => void, fallback: JobsKey) {
    if (writing.current) return false;
    writing.current = true;
    setBusy(true);
    report(undefined);
    setMessage(undefined);
    setNotice(undefined);
    try {
      await action();
      setMessage(success);
      return true;
    } catch (cause) {
      if (cause instanceof JobInputError) report({ key: cause.key, field: cause.field });
      else report({ key: fallback });
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  async function save(draft: JobDraft, id?: string) {
    if (await write(() => saveJob(db, draft, id), 'Lamaran tersimpan.', setEditorError, 'Lamaran gagal disimpan. Periksa ruang penyimpanan browser, lalu coba lagi.')) closeEditor();
  }
  async function remove(id: string) {
    if (await write(() => deleteJob(db, id), 'Lamaran dihapus.', setEditorError, 'Lamaran gagal dihapus. Coba lagi.')) closeEditor(true);
  }
  function requestDelete(job: Application){setDeleteError(undefined);setDeleteTarget(job);}
  async function confirmListDelete(){
    if(!deleteTarget)return;
    if(await write(()=>deleteJob(db,deleteTarget.id),'Lamaran dihapus.',setDeleteError,'Lamaran gagal dihapus. Coba lagi.')){
      setDeleteTarget(undefined);
      requestAnimationFrame(()=>addButton.current?.focus());
    }
  }
  function move(job: Application, next: JobStatus) {
    if (job.status === next) return Promise.resolve(false);
    return write(() => moveJob(db, job.id, next), 'Lamaran tersimpan.', next => setError(next?.key), 'Status gagal diubah. Coba lagi.').then(ok => {
      if (ok) {
        setMessage(undefined);
        setNotice({ kind: 'moved', job, next });
      }
      return ok;
    });
  }
  function downloadCsv() {
    setError(undefined);
    setMessage(undefined);
    setNotice(undefined);
    try {
      const url = URL.createObjectURL(new Blob(['\uFEFF', jobsCsv(shown, cvTitles, statusLabels, lang)], { type: 'text/csv;charset=utf-8' }));
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'carkit-lamaran.csv';
        document.body.append(link);
        try { link.click(); } finally { link.remove(); }
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1_000);
      }
      setNotice({ kind: 'csv', count: shown.length });
    } catch {
      setError('CSV tidak bisa disiapkan. Coba lagi.');
    }
  }
  function clearFilters() {
    setQuery('');
    setStatus('all');
  }

  return <section className="jobs-page" lang={lang} data-language={lang} aria-labelledby="jobs-heading">
    <div className="jobs-heading">
      <div>
        <p className="eyebrow">{t('RUANG KERJA KARIER')}</p>
        <h1 id="jobs-heading">{t('Pelacak Lamaran')}</h1>
        <p>{t('Catat lowongan, pantau status, dan tautkan CV yang kamu kirim.')}</p>
      </div>
      <button ref={addButton} type="button" className="button primary" disabled={!data || busy} onClick={() => openEditor({})}><span aria-hidden="true">＋</span> {t('Tambah lamaran')}</button>
    </div>
    {readError ? <div className="jobs-message jobs-error">
      <p role="alert">{t('Data lamaran tidak bisa dibuka. Izinkan penyimpanan situs di browser, lalu coba lagi.')}</p>
      <button type="button" className="button" onClick={() => { setReadError(false); setRetry(value => value + 1); }}>{t('Coba lagi')}</button>
    </div> : !data ? <p role="status">{t('Memuat lamaran…')}</p> : <>
      <dl className="jobs-metrics" aria-label={t('Ringkasan semua lamaran')}>
        <div><dt>{t('Total lamaran')}</dt><dd>{metrics.total}</dd></div>
        <div data-stage="interview"><dt>{t('Wawancara')}</dt><dd>{metrics.interview}</dd></div>
        <div data-stage="offer"><dt>{t('Tawaran')}</dt><dd>{metrics.offer}</dd></div>
      </dl>
      <section className="jobs-worklist" aria-labelledby="jobs-worklist-heading">
        <div className="jobs-worklist-head">
          <div><h2 id="jobs-worklist-heading">{t('Daftar lamaran')}</h2><p aria-live="polite">{countText}</p></div>
          <div className="jobs-worklist-actions">
            <div className="jobs-views" role="group" aria-label={t('Tampilan lamaran')}>
              <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t('Tabel')}</button>
              <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}>{t('Kanban')}</button>
            </div>
            <button type="button" className="button" onClick={downloadCsv} disabled={!shown.length}>{t('Ekspor hasil filter (CSV)')}</button>
          </div>
        </div>
        <div className="jobs-filters">
          <label>{t('Cari lamaran')}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Nama perusahaan atau posisi')} autoComplete="off" /></label>
          <label>{t('Filter status')}<select value={status} onChange={event => {
            const next = event.target.value;
            if (next === 'all' || isJobStatus(next)) setStatus(next);
          }}>
            <option value="all">{t('Semua status')}</option>
            {JOB_STATUSES.map(stage => <option key={stage} value={stage}>{statusLabels[stage]}</option>)}
          </select></label>
          {filtered && <button type="button" className="button" onClick={clearFilters}>{t('Hapus filter')}</button>}
        </div>
        <div aria-live="polite" className={feedback ? 'jobs-message jobs-success' : 'jobs-sr'}>{feedback}</div>
        {error && <p className="jobs-message jobs-error" role="alert">{t(error)}</p>}
        {view === 'board' ? <JobsBoard jobs={shown} cvTitles={cvTitles} letterTitles={letterTitles} busy={busy} edit={job => openEditor({ job })} move={move} remove={requestDelete} />
          : shown.length > 0 && <JobsTable jobs={shown} cvTitles={cvTitles} letterTitles={letterTitles} busy={busy} edit={job => openEditor({ job })} remove={requestDelete} />}
        {!shown.length && <div className="jobs-empty">
          <h3>{filtered ? t('Tidak ada hasil') : t('Belum ada lamaran')}</h3>
          <p>{filtered ? t('Coba kata kunci atau status lain.') : t('Tambahkan lowongan pertamamu, meski belum mengirim lamaran.')}</p>
          {filtered ? <button type="button" className="button" onClick={clearFilters}>{t('Hapus filter')}</button>
            : <button type="button" className="button primary" onClick={() => openEditor({})}>{t('Catat lowongan pertama')}</button>}
        </div>}
      </section>
    </>}
    {deleteTarget&&<ConfirmDialog title={lang==='en'?'Delete application':'Hapus lamaran'} busy={busy} cancel={()=>setDeleteTarget(undefined)} actions={<>
      <button className="button" type="button" disabled={busy} onClick={()=>setDeleteTarget(undefined)}>{t('Batal')}</button>
      <button className="button danger" type="button" disabled={busy} onClick={()=>void confirmListDelete()}>{busy?t('Menghapus…'):t('Ya, hapus lamaran')}</button>
    </>}><p>{t.fill('Hapus lamaran {position} di {company}? CV tertaut tidak ikut dihapus.',{position:deleteTarget.position,company:deleteTarget.company})}</p><p>{lang==='en'?'Linked documents are kept.':'Dokumen tertaut tetap tersimpan.'}</p>{deleteError&&<p role="alert">{jobInputErrorMessage(deleteError,lang)}</p>}</ConfirmDialog>}
    {editor && <JobEditor editor={editor} cvs={data?.cvs ?? []} letters={data?.letters ?? []} busy={busy} error={editorError ? jobInputErrorMessage(editorError, lang) : ''}
      close={() => closeEditor()} save={save} remove={remove} />}
  </section>;
}