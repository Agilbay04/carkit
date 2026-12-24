import { ConfirmDialog } from '../../ConfirmDialog';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Application, CV, Letter } from '../../db';
import { isJobStatus, jobPostingHref, JOB_STATUSES, jobStatusLabels, type JobDraft } from './jobs-data';
import { useJobsText } from './jobs-locale';
import { CurrencyField,MoneyField } from '../../FormattedFields';
import { Field } from '../../DocumentStyle';
import { localToday, validMoney } from '../../input-validation';

export type EditorState = { job?: Application };

/** The asterisk is decorative; screen readers hear the localized word, and the dialog description states the rule too. */
function RequiredMarker({ label }: { label: string }) {
  return <span className="jobs-required"><span aria-hidden="true">*</span><span className="jobs-sr">{label}</span></span>;
}

export default function JobEditor({ editor, cvs, letters=[], busy, error, close, save, remove }: {
  editor: EditorState;
  cvs: CV[];
  letters?: Letter[];
  busy: boolean;
  error: string;
  close: () => void;
  save: (draft: JobDraft, id?: string) => void;
  remove: (id: string) => void;
}) {
  const { lang, t } = useJobsText();
  const statusLabels = useMemo(() => jobStatusLabels(lang), [lang]);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const helpId = useId();
  const deleteButton = useRef<HTMLButtonElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { job } = editor;
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLInputElement>('input[name="company"]')?.focus();
    return () => dialog?.close();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || confirmDelete) return;
    const data = new FormData(event.currentTarget);
    const get = (key: string) => String(data.get(key) ?? '');
    const status = get('status');
    if (!isJobStatus(status)) return;
    save({ company: get('company'), position: get('position'), status, appliedDate: get('appliedDate'),
      interviewDate: get('interviewDate'), jobUrl: get('jobUrl'), salaryMax:get('salaryMax'),salaryCurrency:get('salaryCurrency'), salaryRange: get('salaryRange') || (get('keepSalary') ? job?.salaryRange : ''), cvId: get('cvId'), letterId: get('letterId'), notes: get('notes') }, job?.id);
  }

  const usableUrl = jobPostingHref(job?.jobUrl);
  return <><dialog className="jobs-editor" lang={lang} ref={ref} aria-labelledby={titleId} aria-describedby={helpId} data-language={lang} onCancel={event => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <form onSubmit={submit} noValidate>
      <div className="jobs-editor-head">
        <div><h2 id={titleId}>{job ? t('Ubah lamaran') : t('Tambah lamaran')}</h2><p id={helpId}>{t('Perusahaan dan posisi wajib diisi.')}</p></div>
        <button type="button" className="button jobs-icon-button" aria-label={t('Tutup formulir lamaran')} disabled={busy} onClick={close}><span aria-hidden="true">×</span></button>
      </div>
      <fieldset disabled={busy || confirmDelete} className="jobs-fields">
        <label>{t('Perusahaan')} <RequiredMarker label={t('Wajib')} /><input name="company" defaultValue={job?.company} maxLength={20_000} required autoComplete="organization" placeholder={t('Contoh: PT Nusantara Digital')} /></label>
        <label>{t('Posisi')} <RequiredMarker label={t('Wajib')} /><input name="position" defaultValue={job?.position} maxLength={20_000} required autoComplete="off" placeholder={t('Contoh: Analis Data Magang')} /></label>
        <Field id={`${helpId}-status`} label={t('Status')}><select id={`${helpId}-status`} name="status" defaultValue={job?.status ?? 'wishlist'}>
          {JOB_STATUSES.map(status => <option key={status} value={status}>{statusLabels[status]}</option>)}
        </select></Field>
        <MoneyField label={t('Kisaran gaji')} name="salaryRange" initial={job?.salaryRange && validMoney(job.salaryRange) ? job.salaryRange : ''} placeholder="6000000"/>
        <MoneyField label={t('Gaji maksimum')} name="salaryMax" initial={job?.salaryMax} placeholder="8000000"/>
        <CurrencyField name="salaryCurrency" value={job?.salaryCurrency}/>
        {job?.salaryRange && !validMoney(job.salaryRange) && <label className="jobs-field-wide"><input type="checkbox" name="keepSalary" defaultChecked />{lang==='en'?'Keep previous amount if blank: ':'Simpan nilai lama jika kosong: '}{job.salaryRange}</label>}
        <Field label={t('Tanggal melamar')}><input name="appliedDate" type="date" max={localToday()} defaultValue={job?.appliedDate} /></Field>
        <Field label={t('Tanggal wawancara')}><input name="interviewDate" type="date" defaultValue={job?.interviewDate} /></Field>
        <div className="jobs-field-wide">
          <Field label={t('Tautan lowongan')}><input name="jobUrl" type="url" inputMode="url" defaultValue={job?.jobUrl} placeholder={t('https://…')} maxLength={20_000} autoComplete="url" spellCheck={false} /></Field>
          {usableUrl && <a className="jobs-text-link" href={usableUrl} target="_blank" rel="noopener noreferrer">{t('Buka lowongan ↗')}</a>}
        </div>
        <div className="jobs-field-wide">
          <Field id={`${helpId}-cv-field`} label={t('CV tertaut')}><select id={`${helpId}-cv-field`} name="cvId" defaultValue={job?.cvId ?? ''} aria-describedby={`${helpId}-cv`}>
            <option value="">{t('Tidak ditautkan')}</option>
            {cvs.map(cv => <option key={cv.id} value={cv.id}>{cv.title || t('CV tanpa judul')}</option>)}
          </select></Field>
          <p className="jobs-field-help" id={`${helpId}-cv`}>{t('Tautan menunjuk CV yang bisa diedit, bukan salinan tetap.')} <Link className="jobs-text-link" to="/cv">{t('Kelola CV')}</Link></p>
        </div>
        <Field className="jobs-field-wide" id={`${helpId}-letter`} label={t('Surat lamaran tertaut')}><select id={`${helpId}-letter`} name="letterId" defaultValue={job?.letterId ?? ''}><option value="">{t('Tidak ditautkan')}</option>{letters.map(letter=><option key={letter.id} value={letter.id}>{letter.title}</option>)}</select></Field>
        <Field className="jobs-field-wide" label={t('Catatan')}><textarea name="notes" defaultValue={job?.notes} maxLength={20_000} rows={4} placeholder={t('Simpan catatan, nama perekrut, atau hasil wawancara.')} /></Field>
      </fieldset>
      {error && <p className="jobs-message jobs-error" role="alert">{error}</p>}
      <div className="jobs-editor-actions">

        {job && <button ref={deleteButton} type="button" className="button danger jobs-delete" disabled={busy} onClick={() => setConfirmDelete(true)}>{t('Hapus')}</button>}
        <button type="button" className="button" disabled={busy} onClick={close}>{t('Batal')}</button>
        <button type="submit" className="button primary" disabled={busy}>{busy ? t('Menyimpan…') : t('Simpan lamaran')}</button>
      </div>
    </form>
  </dialog>{confirmDelete&&job&&<ConfirmDialog title={t('Ya, hapus lamaran')} cancel={()=>setConfirmDelete(false)} busy={busy} actions={<>
   <button type="button" className="button" disabled={busy} onClick={()=>setConfirmDelete(false)}>{t('Kembali ke formulir')}</button><button type="button" className="button danger" disabled={busy} onClick={()=>remove(job.id)}>{busy?t('Menghapus…'):t('Ya, hapus lamaran')}</button>
  </>}><p>{t.fill('Hapus lamaran {position} di {company}? CV tertaut tidak ikut dihapus.',{position:job.position,company:job.company})}</p>{error&&<p role="alert">{error}</p>}</ConfirmDialog>}</>;
}