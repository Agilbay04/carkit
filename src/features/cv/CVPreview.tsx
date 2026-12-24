import type { ReactNode } from 'react';
import type { CV } from '../../db';
import { useCVLanguage } from './cv-locale';
import { cvLocale, type CVKey } from './cv-text';
import { webLink } from './repository';

const filled = (value?: string) => Boolean(value?.trim());
const join = (values: (string | undefined)[]) => values.filter(filled).join(' · ');
function formatMonth(value: string | undefined, lang: 'id' | 'en') {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return '';
  return new Intl.DateTimeFormat(cvLocale(lang), { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}-01T00:00:00Z`));
}

function LinkText({ value }: { value?: string }) {
  const url = webLink(value);
  return url ? <span>{url}</span> : null;
}

import { fonts } from '../../DocumentStyle';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h3>{title}</h3>{children}</section>;
}

function Entry({ title, meta, children }: { title: string; meta?: string; children?: ReactNode }) {
  return <div className="carkit-cv-paper-entry">
    {(title || meta) && <div className="carkit-cv-paper-entry-head">
      {title && <h4>{title}</h4>}{meta && <p>{meta}</p>}
    </div>}
    {children}
  </div>;
}

export default function CVPreview({ cv }: { cv: CV }) {
  const { lang, t } = useCVLanguage();
  const { profile } = cv;
  const contact = join([profile.email, profile.phone, profile.location]);
  const links = [profile.linkedin, profile.portfolio].filter(url => webLink(url));
  const experiences = cv.experiences.filter(item => [item.role, item.company, item.location, ...item.highlights].some(filled));
  const education = cv.educations.filter(item => [item.institution, item.degree, item.fieldOfStudy, item.graduationYear, item.gpa].some(filled));
  const skills = cv.skills.filter(filled);
  const projects = (cv.projects ?? []).filter(item => filled(item.name) || filled(item.description) || webLink(item.link));
  const certifications = (cv.certifications ?? []).filter(item => [item.name, item.issuer, item.year].some(filled));
  const content = filled(profile.fullName) || filled(profile.summary) || Boolean(contact) || links.length || experiences.length || education.length || skills.length || projects.length || certifications.length;

  return <article className="carkit-cv-paper" data-document-theme={cv.style?.theme ?? 'classic'} style={{fontFamily: fonts[cv.style?.font ?? 'sans'].css}} aria-label={t('Dokumen CV')}>
    {!content && <div className="carkit-cv-paper-empty"><strong>{t('Kertas masih kosong')}</strong><p>{t('Isi profil atau tambahkan bagian untuk melihat hasil CV di sini.')}</p></div>}
    {(filled(profile.fullName) || contact || links.length > 0) && <header className="carkit-cv-paper-header">
      {filled(profile.fullName) && <h2>{profile.fullName}</h2>}
      {contact && <p>{contact}</p>}
      {links.map((url, i) => <p key={i}><LinkText value={url} /></p>)}
    </header>}
    {filled(profile.summary) && <Section title={t('Ringkasan')}><p className="carkit-cv-paper-prose cv-justify">{profile.summary}</p></Section>}
    {experiences.length > 0 && <Section title={t('Pengalaman')}>{experiences.map(item => {
      const date = [formatMonth(item.startDate, lang), item.isCurrent ? t('Saat ini') : formatMonth(item.endDate, lang)].filter(Boolean).join(' – ');
      const highlights = item.highlights.filter(filled);
      return <Entry key={item.id} title={join([item.role, item.company])} meta={join([item.location, date])}>
        {highlights.length > 0 && <ul>{highlights.map((line, i) => <li key={i} className="cv-justify">{line}</li>)}</ul>}
      </Entry>;
    })}</Section>}
    {education.length > 0 && <Section title={t('Pendidikan')}>{education.map(item =>
      <Entry key={item.id} title={item.institution.trim()} meta={join([item.degree, item.fieldOfStudy, item.graduationYear, item.gpa?.trim() ? `${t('IPK')} ${item.gpa}` : undefined])} />
    )}</Section>}
    {skills.length > 0 && <Section title={t('Keahlian')}><p className="carkit-cv-paper-prose">{skills.join(' · ')}</p></Section>}
    {projects.length > 0 && <Section title={t('Proyek')}>{projects.map(item =>
      <Entry key={item.id} title={item.name.trim()} meta={webLink(item.link)}>
        {filled(item.description) && <p className="carkit-cv-paper-prose cv-justify">{item.description}</p>}
      </Entry>
    )}</Section>}
    {certifications.length > 0 && <Section title={t('Sertifikasi')}>{certifications.map(item =>
      <Entry key={item.id} title={item.name.trim()} meta={join([item.issuer, item.year])} />
    )}</Section>}
  </article>;
}
