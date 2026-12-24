import {Icon} from '../../toolkit';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createColumnHelper, createSortedRowModel, rowSortingFeature, sortFn_text, tableFeatures, useTable } from '@tanstack/react-table';
import type { Application } from '../../db';
import type { Language } from '../../language';
import { JOB_STATUSES, jobStatusLabels, type JobStatus } from './jobs-data';
import { useJobsText, type JobsT } from './jobs-locale';

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns: { text: sortFn_text } });
const column = createColumnHelper<typeof features, Application>();
// Stored dates are calendar days (YYYY-MM-DD) formatted in UTC so the shown day never shifts with the viewer's time zone.
const dateFormats: Record<Language, Intl.DateTimeFormat> = {
  id: new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' }),
  en: new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }),
};

export function JobStatusTag({ status }: { status: JobStatus }) {
  const { lang } = useJobsText();
  return <span className="jobs-status" data-stage={status}>{jobStatusLabels(lang)[status]}</span>;
}

export function JobDate({ value }: { value?: string }) {
  const { lang, t } = useJobsText();
  return value ? <time dateTime={value} lang={lang}>{dateFormats[lang].format(new Date(`${value}T00:00:00Z`))}</time>
    : <span role="img" aria-label={t('Belum ditetapkan')}>—</span>;
}

export function JobCvLink({ id, title }: { id: string; title: string }) {
  return <Link className="jobs-text-link" to={`/cv?id=${encodeURIComponent(id)}`}>{title}</Link>;
}

/** Accessible name of the button that opens a record; user content is inserted verbatim. */
export function editJobLabel(t: JobsT, job: Pick<Application, 'position' | 'company'>) {
  return t.fill('Ubah lamaran {position} di {company}', { position: job.position, company: job.company });
}

export function JobLetterLink({id,title}:{id:string;title:string}){
  return <Link className="jobs-text-link" to={`/surat?id=${encodeURIComponent(id)}`}>{title}</Link>;
}

export function JobDeleteButton({job,disabled,onDelete}:{job:Application;disabled:boolean;onDelete:(job:Application)=>void}){
  const {lang,t}=useJobsText();
  return <button type="button" className="button icon-button danger jobs-row-delete" disabled={disabled}
    title={t('Hapus')} aria-label={`${lang==='en'?'Delete application':'Hapus lamaran'}: ${job.position} · ${job.company}`} onClick={()=>onDelete(job)}><Icon name="trash" size={17}/></button>;
}

export default function JobsTable({ jobs, cvTitles, letterTitles, edit, remove, busy }: {
  jobs: Application[];
  cvTitles: ReadonlyMap<string, string>;
  letterTitles?: ReadonlyMap<string,string>;
  edit: (job: Application) => void;
  remove: (job: Application) => void;
  busy: boolean;
}) {
  const { t, lang } = useJobsText();
  const columns = useMemo(() => column.columns([
    column.accessor('position', {
      header: t('Posisi'), sortFn: 'text',
      cell: ({ row }) => <button type="button" className="jobs-title-button" onClick={() => edit(row.original)}
        aria-label={editJobLabel(t, row.original)}>{row.original.position}</button>,
    }),
    column.accessor('company', { header: t('Perusahaan'), sortFn: 'text' }),
    column.accessor('status', {
      header: t('Status'), sortDescFirst: false,
      sortFn: (a, b) => JOB_STATUSES.indexOf(a.original.status) - JOB_STATUSES.indexOf(b.original.status),
      cell: ({ row }) => <JobStatusTag status={row.original.status} />,
    }),
    column.accessor('appliedDate', {
      header: t('Tanggal melamar'), sortFn: 'text', sortDescFirst: true, sortUndefined: 'last',
      cell: ({ row }) => <JobDate value={row.original.appliedDate} />,
    }),
    column.accessor(job => job.cvId ? cvTitles.get(job.cvId) : undefined, {
      id: 'cv', header: t('CV tertaut'), sortFn: 'text', sortUndefined: 'last',
      cell: ({ row, getValue }) => {
        const title = getValue();
        return row.original.cvId && title ? <JobCvLink id={row.original.cvId} title={title} /> : <span aria-hidden="true">—</span>;
      },
    }),
    ...(letterTitles?.size ? [column.accessor(job=>job.letterId?letterTitles.get(job.letterId):undefined,{id:'letter',header:t('Surat lamaran tertaut'),sortFn:'text',cell:({row,getValue})=>{const title=getValue();return row.original.letterId&&title?<JobLetterLink id={row.original.letterId} title={title}/>: '—';}})] : []),
  ]), [cvTitles, letterTitles, edit, t]);
  // A language switch re-creates the column definitions; sorting state stays because row ids and column ids are unchanged.
  const table = useTable({ features, columns, data: jobs, getRowId: job => job.id, enableMultiSort: false });
  return <div className="jobs-table-scroll" role="region" aria-label={t('Daftar lamaran')} tabIndex={0}>
    <table className="jobs-table">
      <caption className="jobs-sr">{t('Daftar lamaran. Pilih judul kolom untuk mengurutkan.')}</caption>
      <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => {
        const sorted = header.column.getIsSorted();
        return <th key={header.id} scope="col" aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}>
          <button type="button" onClick={header.column.getToggleSortingHandler()}>
            <table.FlexRender header={header} /> <span aria-hidden="true">{sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : '↕'}</span>
          </button>
        </th>;
      })}<th className="jobs-row-actions" scope="col">{lang==='en'?'Actions':'Aksi'}</th></tr>)}</thead>
      <tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>
        {row.getAllCells().map(cell => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}
        <td className="jobs-row-actions"><JobDeleteButton job={row.original} disabled={busy} onDelete={remove}/></td>
      </tr>)}</tbody>
    </table>
  </div>;
}