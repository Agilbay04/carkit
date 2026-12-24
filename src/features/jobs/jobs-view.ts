import type { Application } from '../../db';
import type { Language } from '../../language';
import { jobsText, type JobsText } from './jobs-text';

export type JobFilter = Application['status'] | 'all';

// Indonesian is matched with its own case-folding; English uses the same so existing results never change.
const fold = (value: string) => value.toLocaleLowerCase('id');
export function filterJobs(jobs: readonly Application[], query: string, status: JobFilter) {
  const term = fold(query.trim());
  return jobs.filter(job => (status === 'all' || job.status === status) &&
    (fold(job.company).includes(term) || fold(job.position).includes(term)));
}

export function jobMetrics(jobs: readonly Application[]) {
  let interview = 0;
  let offer = 0;
  for (const job of jobs) {
    if (job.status === 'interview') interview++;
    if (job.status === 'offer') offer++;
  }
  return { total: jobs.length, interview, offer };
}

function csvCell(value = '') {
  // Quote every field to prevent delimiters from starting a new spreadsheet cell.
  // Prefix formula-like text before escaping, including values hidden by whitespace.
  const prefix = /^[\t\r\n]|^[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(value) ? "'" : '';
  return `"${prefix}${value.replaceAll('"', '""')}"`;
}

/** Column names are interface text and follow `lang`; cell values are the stored records and are never translated. */
export function jobsCsvHeader(t: JobsText = jobsText('id')) {
  return [t.Perusahaan, t.Posisi, t.Status, t['Tautan lowongan'], t['Tanggal melamar'], t['Tanggal wawancara'], t['Kisaran gaji'], t['CV tertaut'], t.Catatan];
}

export function jobsCsv(jobs: readonly Application[], cvTitles: ReadonlyMap<string, string>, statusLabels: Readonly<Record<Application['status'], string>>, lang: Language = 'id') {
  const header = jobsCsvHeader(jobsText(lang));
  const rows = jobs.map(job => [job.company, job.position, statusLabels[job.status], job.jobUrl, job.appliedDate, job.interviewDate,
    job.salaryCurrency && job.salaryRange ? `${job.salaryCurrency} ${job.salaryRange}${job.salaryMax?`–${job.salaryMax}`:''}` : job.salaryMax ? `${job.salaryRange}–${job.salaryMax}` : job.salaryRange, job.cvId ? cvTitles.get(job.cvId) : undefined, job.notes]);
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}