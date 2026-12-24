import { z } from 'zod';
import type { Application, CarkitDB } from '../../db';
import type { Language } from '../../language';
import { jobsText, type JobsKey } from './jobs-text';

export type JobStatus = Application['status'];
export const JOB_STATUSES = ['wishlist', 'applied', 'screening', 'interview', 'offer', 'rejected'] as const satisfies readonly JobStatus[];
/** Indonesian status names; kept for compatibility. Interface code uses `jobStatusLabels(lang)`. */
export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  wishlist: 'Incaran', applied: 'Dilamar', screening: 'Seleksi',
  interview: 'Wawancara', offer: 'Tawaran', rejected: 'Ditolak',
};
/** Display names only. Stored values stay the stable IDs in `JOB_STATUSES`. */
export function jobStatusLabels(lang: Language): Record<JobStatus, string> {
  const t = jobsText(lang);
  return { wishlist: t.Incaran, applied: t.Dilamar, screening: t.Seleksi, interview: t.Wawancara, offer: t.Tawaran, rejected: t.Ditolak };
}
const statusSchema = z.enum(JOB_STATUSES);
export function isJobStatus(value: unknown): value is JobStatus {
  return statusSchema.safeParse(value).success;
}

const text = z.string().max(20_000, 'Gunakan maksimal 20.000 karakter.');
const required = text.trim().min(1, 'wajib diisi.');
const postingUrl = z.url({ protocol: /^https?$/, error: 'gunakan alamat HTTP atau HTTPS.' });
export function jobPostingHref(value?: string) {
  const result = postingUrl.safeParse(value);
  return result.success ? new URL(result.data).href : undefined;
}
import { validMoney, validPastDate } from '../../input-validation.ts';
import { currencies } from '../../financial-format.ts';
const jobInput = z.object({
  company: required,
  position: required,
  status: statusSchema,
  jobUrl: postingUrl.optional(),
  appliedDate: z.iso.date({error: 'tanggal tidak valid.'}).refine(validPastDate,'tanggal tidak boleh melebihi hari ini.').optional(),
  interviewDate: z.iso.date({error: 'tanggal tidak valid.'}).optional(),
  salaryRange: text.optional(),
  salaryMax: text.optional(),
  salaryCurrency:z.enum(currencies).optional(),
  letterId: z.uuid().optional(),
  cvId: z.uuid().optional(),
  notes: text.optional(),
});
const fieldLabels: Record<keyof z.infer<typeof jobInput>, JobsKey> = {
  company: 'Perusahaan', position: 'Posisi', status: 'Status', jobUrl: 'Tautan lowongan',
  appliedDate: 'Tanggal melamar', interviewDate: 'Tanggal wawancara',
  salaryRange: 'Kisaran gaji', salaryMax: 'Gaji maksimum', salaryCurrency:'Mata uang', letterId: 'Surat lamaran tertaut', cvId: 'CV tertaut', notes: 'Catatan',
};
/** Validation messages raised by the schema, keyed so they can be shown in either language. */
const validationKeys = ['Gunakan maksimal 20.000 karakter.', 'wajib diisi.', 'gunakan alamat HTTP atau HTTPS.', 'tanggal tidak valid.', 'tanggal tidak boleh melebihi hari ini.'] as const satisfies readonly JobsKey[];
export type JobDraft = Pick<Application, 'company' | 'position' | 'status'> &
  Partial<Record<'jobUrl' | 'appliedDate' | 'interviewDate' | 'salaryRange' | 'salaryMax' | 'salaryCurrency' | 'letterId' | 'cvId' | 'notes', string>>;

/** Identifies a validation or lookup message independently of the language it is shown in. */
export type JobMessage = { key: JobsKey; field?: JobsKey };
/** `message` is the Indonesian text (stable for callers and tests); `key` and `field` localize it in the interface. */
export class JobInputError extends Error implements JobMessage {
  readonly key: JobsKey;
  readonly field?: JobsKey;
  constructor(key: JobsKey, field?: JobsKey) {
    super(field ? `${jobsText('id')[field]}: ${jobsText('id')[key]}` : jobsText('id')[key]);
    this.name = 'JobInputError';
    this.key = key;
    this.field = field;
  }
}
export function jobInputErrorMessage({ key, field }: JobMessage, lang: Language) {
  const t = jobsText(lang);
  return field ? `${t[field]}: ${t[key]}` : t[key];
}
function validateDraft(draft: JobDraft) {
  const result = jobInput.safeParse({
    company: draft.company, position: draft.position, status: draft.status,
    jobUrl: draft.jobUrl?.trim() || undefined,
    appliedDate: draft.appliedDate || undefined,
    interviewDate: draft.interviewDate || undefined,
    salaryRange: draft.salaryRange?.trim() || undefined,
    salaryMax: draft.salaryMax?.trim() || undefined,
    salaryCurrency: draft.salaryCurrency || undefined,
    letterId: draft.letterId || undefined,
    cvId: draft.cvId || undefined,
    notes: draft.notes?.trim() ? draft.notes : undefined,
  });
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = fieldLabels[issue.path[0] as keyof typeof fieldLabels];
    const key = validationKeys.find(candidate => candidate === issue.message);
    if (!field || issue.code === 'invalid_value' || !key) throw new JobInputError('Periksa status lamaran.');
    throw new JobInputError(key, field);
  }
  return result.data;
}

export async function saveJob(store: CarkitDB, draft: JobDraft, id?: string) {
  const input = validateDraft(draft);
  return store.transaction('rw', store.applications, store.cvs,store.letters, async () => {
    const old=id?await store.applications.get(id):undefined;
    if (id && !old) throw new JobInputError('Lamaran tidak ditemukan.');
    if(input.salaryRange && !validMoney(input.salaryRange) && input.salaryRange!==old?.salaryRange) throw new JobInputError('masukkan nominal angka yang valid.','Kisaran gaji');
    if(input.salaryMax && (!validMoney(input.salaryMax)||!input.salaryRange||!validMoney(input.salaryRange)||Number(input.salaryMax)<Number(input.salaryRange))) throw new JobInputError('masukkan batas atas yang valid dan tidak kurang dari nominal awal.','Gaji maksimum');
    if(input.letterId && (await store.letters.get(input.letterId))?.fields.kind!=='cover') throw new JobInputError('Surat lamaran tidak ditemukan.');
    if (input.cvId && !await store.cvs.get(input.cvId)) {
      throw new JobInputError('CV tidak ditemukan. Pilih CV lain atau lepas tautan.');
    }
    const job = { ...input, salaryCurrency:input.salaryRange&&validMoney(input.salaryRange)?input.salaryCurrency:undefined, id: id ?? crypto.randomUUID(), updatedAt: Date.now() };
    if (id) await store.applications.put(job);
    else await store.applications.add(job);
    return job.id;
  });
}

export async function moveJob(store: CarkitDB, id: string, status: JobStatus) {
  if (!isJobStatus(status)) throw new JobInputError('Status lamaran tidak valid.');
  if (!await store.applications.update(id, { status, updatedAt: Date.now() })) {
    throw new JobInputError('Lamaran tidak ditemukan.');
  }
}

export function deleteJob(store: CarkitDB, id: string) {
  return store.applications.delete(id);
}

export function loadJobs(store: CarkitDB) {
  return store.transaction('r', store.applications, store.cvs,store.letters, async () => ({
    jobs: await store.applications.orderBy('updatedAt').reverse().toArray(),
    cvs: await store.cvs.orderBy('updatedAt').reverse().toArray(),
    letters: (await store.letters.orderBy('updatedAt').reverse().toArray()).filter(letter=>letter.fields.kind==='cover'),
  }));
}