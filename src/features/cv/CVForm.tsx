import { PhoneField } from '../../FormattedFields';
import { useId, type HTMLAttributes, type ReactNode } from 'react';
import type { CV } from '../../db';
import { useCVLanguage } from './cv-locale';
import { currentMonth, currentYear } from '../../input-validation';
import { cvLocale } from './cv-text';
import { Field as EditorField } from '../../DocumentStyle';

type Change = (update: (cv: CV) => CV) => void;
type Entry = { id: string };
const key = () => crypto.randomUUID();
const optional = (value: string) => value.trim() || undefined;

function Field({ label, value, set, type = 'text', multiline = false, hint, disabled = false, placeholder, autoComplete, inputMode, allowFutureYear = false }: {
  label: string; value?: string; set: (value: string) => void;
  type?: 'text' | 'email' | 'tel' | 'url' | 'month' | 'number'; multiline?: boolean; hint?: string; disabled?: boolean;
  placeholder?: string; allowFutureYear?:boolean; autoComplete?: string; inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  const { lang } = useCVLanguage();
  const id = useId();
  const describedBy = hint ? `${id}-hint` : undefined;
  const spellCheck = type === 'url' || type === 'email' ? false : undefined;
  return <EditorField className="carkit-cv-field" label={label} id={id} hint={hint}>
    {multiline
      ? <textarea id={id} value={value ?? ''} maxLength={20_000} onChange={e => set(e.target.value)} rows={4}
          disabled={disabled} placeholder={placeholder} aria-describedby={describedBy} />
      : <input id={id} type={type} value={value ?? ''} maxLength={20_000} onChange={e => set(e.target.value)} disabled={disabled}
          placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} spellCheck={spellCheck}
          min={type==='number'?1:type==='month'?'0001-01':undefined} max={type==='number'?(allowFutureYear?'9999':currentYear()):type==='month'?currentMonth():undefined} step={type==='number'?1:undefined} lang={type === 'month' ? cvLocale(lang) : undefined} aria-describedby={describedBy} />}
  </EditorField>;
}

function Section({ title, children, eyebrow, description }: { title: string; children: ReactNode; eyebrow: string; description?: string }) {
  const id = useId();
  return <section className="carkit-cv-section" aria-labelledby={`${id}-title`}>
    <header><p>{eyebrow}</p><h3 id={`${id}-title`}>{title}</h3>{description && <p className="carkit-cv-section-description">{description}</p>}</header>
    {children}
  </section>;
}

function EntryActions({ index, count, label, move, remove }: {
  index: number; count: number; label: string; move: (direction: -1 | 1) => void; remove: () => void;
}) {
  const { t } = useCVLanguage();
  return <div className="carkit-cv-entry-actions">
    {count > 1 && <>
      <button type="button" className="button" disabled={index === 0} title={t.fill('Naikkan {label} {number}', { label, number: index + 1 })}
        aria-label={t.fill('Naikkan {label} {number}', { label, number: index + 1 })} onClick={() => move(-1)}><span aria-hidden="true">↑</span></button>
      <button type="button" className="button" disabled={index === count - 1} title={t.fill('Turunkan {label} {number}', { label, number: index + 1 })}
        aria-label={t.fill('Turunkan {label} {number}', { label, number: index + 1 })} onClick={() => move(1)}><span aria-hidden="true">↓</span></button>
    </>}
    <button type="button" className="button danger" onClick={remove}>{t.fill('Hapus {label} {number}', { label, number: index + 1 })}</button>
  </div>;
}

function moved<T>(items: T[], index: number, direction: -1 | 1) {
  const copy = [...items];
  [copy[index], copy[index + direction]] = [copy[index + direction], copy[index]];
  return copy;
}

function Repeater<T extends Entry>({ items, set, blank, label, addLabel, render }: {
  items: T[]; set: (items: T[]) => void; blank: () => T; label: 'pengalaman' | 'pendidikan' | 'proyek' | 'sertifikasi';
  addLabel: 'Tambah pengalaman' | 'Tambah pendidikan' | 'Tambah proyek' | 'Tambah sertifikasi';
  render: (entry: T, patch: (value: Partial<T>) => void) => ReactNode;
}) {
  const { t } = useCVLanguage();
  return <>
    {items.map((entry, index) => <fieldset className="carkit-cv-entry" key={entry.id}>
      <legend>{t(label)} {index + 1}</legend>
      {render(entry, patch => set(items.map(item => item.id === entry.id ? { ...item, ...patch } : item)))}
      <EntryActions index={index} count={items.length} label={t(label)}
        move={direction => set(moved(items, index, direction))} remove={() => set(items.filter(item => item.id !== entry.id))} />
    </fieldset>)}
    <button type="button" className="button carkit-cv-add" onClick={() => set([...items, blank()])}><span aria-hidden="true">＋</span> {t(addLabel)}</button>
  </>;
}

export default function CVForm({ cv, change, disabled }: { cv: CV; change: Change; disabled: boolean }) {
  const { t } = useCVLanguage();
  const set = <K extends keyof CV>(name: K, value: CV[K]) => change(current => ({ ...current, [name]: value }));
  const profile = <K extends keyof CV['profile']>(name: K, value: CV['profile'][K]) =>
    change(current => ({ ...current, profile: { ...current.profile, [name]: value } }));
  return <fieldset className="carkit-cv-form" disabled={disabled} aria-label={t('Isi CV')}>
    <Section eyebrow={t('01 / IDENTITAS')} title={t('Profil')} description={t('Mulai dari informasi yang paling penting untuk lamaranmu.')}>
      <Field label={t('Judul CV')} value={cv.title} set={value => set('title', value)} hint={t('Hanya untuk membedakan dokumen. Tidak dicetak.')} placeholder={t('Misalnya: CV Analis Data')} autoComplete="off" />
      <Field label={t('Nama lengkap')} value={cv.profile.fullName} set={value => profile('fullName', value)} placeholder={t('Misalnya: Ayu Prameswari')} autoComplete="name" />
      <Field label={t('Email')} value={cv.profile.email} type="email" set={value => profile('email', value)} placeholder={t('nama@contoh.com')} autoComplete="email" inputMode="email" />
      <PhoneField label={t('Nomor telepon')} value={cv.profile.phone} onChange={value=>profile('phone',value)}/>
      <Field label={t('Lokasi')} value={cv.profile.location} set={value => profile('location', value)} placeholder={t('Kota, negara')} autoComplete="address-level2" />
      <Field label={t('LinkedIn')} value={cv.profile.linkedin} type="url" set={value => profile('linkedin', optional(value))} placeholder={t('https://linkedin.com/in/nama-kamu')} hint={t('Gunakan tautan lengkap yang diawali https://.')} autoComplete="url" inputMode="url" />
      <Field label={t('Portofolio')} value={cv.profile.portfolio} type="url" set={value => profile('portfolio', optional(value))} placeholder={t('https://portofolio.example.com')} hint={t('Gunakan tautan lengkap yang diawali https://.')} autoComplete="url" inputMode="url" />
      <Field label={t('Ringkasan')} value={cv.profile.summary} set={value => profile('summary', value)} placeholder={t('Ceritakan pengalaman dan tujuanmu dalam beberapa kalimat.')} multiline />
    </Section>
    <Section eyebrow={t('02 / RIWAYAT')} title={t('Pengalaman')} description={t('Mulai dari peran terbaru agar mudah dibaca.')}>
      <Repeater items={cv.experiences} set={items => set('experiences', items)} label="pengalaman" addLabel="Tambah pengalaman"
        blank={() => ({ id: key(), company: '', role: '', location: '', startDate: '', isCurrent: false, highlights: [] })}
        render={(item, patch) => <>
          <Field label={t('Jabatan')} value={item.role} set={role => patch({ role })} placeholder={t('Misalnya: Analis Data')} autoComplete="organization-title" />
          <Field label={t('Perusahaan')} value={item.company} set={company => patch({ company })} placeholder={t('Misalnya: Nusantara Digital')} autoComplete="organization" />
          <Field label={t('Lokasi kerja')} value={item.location} set={location => patch({ location })} placeholder={t('Kota atau jarak jauh')} autoComplete="off" />
          <div className="carkit-cv-field-pair">
            <Field label={t('Bulan mulai')} type="month" value={item.startDate} set={startDate => patch({ startDate })} />
            <Field label={t('Bulan selesai')} type="month" value={item.endDate} disabled={item.isCurrent} set={value => patch({ endDate: optional(value) })} />
          </div>
          <small className="carkit-cv-help">{t('Pilih bulan dan tahun. Kosongkan bulan selesai jika kamu masih bekerja di sini.')}</small>
          <label className="carkit-cv-check"><input type="checkbox" checked={item.isCurrent}
            onChange={e => patch({ isCurrent: e.target.checked, endDate: e.target.checked ? undefined : item.endDate })} />{t('Masih bekerja di sini')}</label>
          <Field label={t('Pencapaian (satu per baris)')} value={item.highlights.join('\n')} multiline set={v => patch({ highlights: v.split('\n') })}
            placeholder={t('Misalnya: Meningkatkan penjualan sebesar 20%.')} hint={t('Tulis satu pencapaian per baris agar tampil sebagai poin.')} />
        </>} />
    </Section>
    <Section eyebrow={t('03 / RIWAYAT')} title={t('Pendidikan')} description={t('Cantumkan pendidikan yang relevan dengan pekerjaan yang kamu incar.')}>
      <Repeater items={cv.educations} set={items => set('educations', items)} label="pendidikan" addLabel="Tambah pendidikan"
        blank={() => ({ id: key(), institution: '', degree: '', fieldOfStudy: '', graduationYear: '' })}
        render={(item, patch) => <>
          <Field label={t('Institusi')} value={item.institution} set={institution => patch({ institution })} placeholder={t('Misalnya: Universitas Indonesia')} autoComplete="organization" />
          <Field label={t('Gelar atau jenjang')} value={item.degree} set={degree => patch({ degree })} placeholder={t('Misalnya: Sarjana Komputer')} autoComplete="off" />
          <Field label={t('Bidang studi')} value={item.fieldOfStudy} set={fieldOfStudy => patch({ fieldOfStudy })} placeholder={t('Misalnya: Sistem Informasi')} autoComplete="off" />
          <div className="carkit-cv-field-pair">
            <Field label={t('Tahun lulus')} type="number" allowFutureYear hint={t('Perkiraan tahun lulus boleh diisi.') } value={item.graduationYear} set={graduationYear => patch({ graduationYear })} placeholder={t('Misalnya: 2025')} inputMode="numeric" autoComplete="off" />
            <Field label={t('IPK (opsional)')} value={item.gpa} set={value => patch({ gpa: optional(value) })} placeholder={t('Misalnya: 3,75')} autoComplete="off" />
          </div>
        </>} />
    </Section>
    <Section eyebrow={t('04 / KEMAMPUAN')} title={t('Keahlian')} description={t('Tambahkan keterampilan yang paling relevan dengan pekerjaanmu.')}>
      {cv.skills.map((value, index) => <div className="carkit-cv-skill" key={index}>
        <Field label={t.fill('Keahlian {number}', { number: index + 1 })} value={value} placeholder={t('Misalnya: Analisis data')}
          set={text => set('skills', cv.skills.map((skill, i) => i === index ? text : skill))} autoComplete="off" />
        <EntryActions index={index} count={cv.skills.length} label={t('keahlian')} move={direction => set('skills', moved(cv.skills, index, direction))}
          remove={() => set('skills', cv.skills.filter((_, i) => index !== i))} />
      </div>)}
      <button type="button" className="button carkit-cv-add" onClick={() => set('skills', [...cv.skills, ''])}><span aria-hidden="true">＋</span> {t('Tambah keahlian')}</button>
    </Section>
    <Section eyebrow={t('05 / PORTOFOLIO')} title={t('Proyek')} description={t('Ceritakan hasil kerja yang paling ingin kamu tunjukkan.')}>
      <Repeater items={cv.projects ?? []} set={items => set('projects', items)} label="proyek" addLabel="Tambah proyek"
        blank={() => ({ id: key(), name: '', description: '' })}
        render={(item, patch) => <>
          <Field label={t('Nama proyek')} value={item.name} set={name => patch({ name })} placeholder={t('Misalnya: Dasbor penjualan')} autoComplete="off" />
          <Field label={t('Tautan proyek')} value={item.link} type="url" set={value => patch({ link: optional(value) })} placeholder={t('https://proyek.example.com')} hint={t('Gunakan tautan lengkap yang diawali https://.')} autoComplete="url" inputMode="url" />
          <Field label={t('Deskripsi proyek')} value={item.description} multiline set={description => patch({ description })} placeholder={t('Apa yang kamu buat dan apa hasilnya?')} />
        </>} />
    </Section>
    <Section eyebrow={t('06 / KUALIFIKASI')} title={t('Sertifikasi')} description={t('Tambahkan sertifikasi yang mendukung kualifikasimu.')}>
      <Repeater items={cv.certifications ?? []} set={items => set('certifications', items)} label="sertifikasi" addLabel="Tambah sertifikasi"
        blank={() => ({ id: key(), name: '', issuer: '', year: '' })}
        render={(item, patch) => <>
          <Field label={t('Nama sertifikasi')} value={item.name} set={name => patch({ name })} placeholder={t('Misalnya: Analitik Data')} autoComplete="off" />
          <Field label={t('Penerbit')} value={item.issuer} set={issuer => patch({ issuer })} placeholder={t('Nama lembaga penerbit')} autoComplete="organization" />
          <Field label={t('Tahun terbit')} type="number" value={item.year} set={year => patch({ year })} placeholder={t('Misalnya: 2025')} inputMode="numeric" autoComplete="off" />
        </>} />
    </Section>
  </fieldset>;
}