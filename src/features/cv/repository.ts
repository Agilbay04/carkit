import type { CarkitDB, CV } from '../../db';
import { z } from 'zod';
import { validEmail, validMonth, validPhone, validYear } from '../../input-validation.ts';
import { CVError } from './errors.js';

const http = z.url({ protocol: /^https?$/ });


export function webLink(value: string | undefined) {
  const result = http.safeParse(value?.trim());
  return result.success ? result.data : undefined;
}

export async function createCV(store: CarkitDB): Promise<CV> {
  const cv: CV = {
    id: crypto.randomUUID(), title: '', updatedAt: Date.now(),
    profile: { fullName: '', email: '', phone: '', location: '', summary: '' },
    experiences: [], educations: [], skills: [], projects: [], certifications: [],
  };
  await store.cvs.add(cv);
  return cv;
}

export async function writeCV(cv: CV, store: CarkitDB) {
  for (const url of [cv.profile.linkedin, cv.profile.portfolio, ...(cv.projects ?? []).map(p => p.link)]) {
    if (url !== undefined && !webLink(url)) throw new CVError('invalidLink');
  }
  if ((cv.profile.phone.trim() && !validPhone(cv.profile.phone)) || (cv.profile.email.trim() && !validEmail(cv.profile.email))) throw new CVError('invalidContact');
  if (cv.educations.some(({graduationYear:y})=>y&&(!/^\d{4}$/.test(y)||y==='0000')) || (cv.certifications??[]).some(({year:y})=>y&&!validYear(y))) throw new CVError('invalidYear');
  for (const item of cv.experiences) {
    if (item.startDate && !validMonth(item.startDate)) throw new CVError('invalidYear');
    if (!item.startDate) {
      throw new CVError('invalidStartMonth');
    }
    if (item.endDate && (item.isCurrent || !validMonth(item.endDate) || item.endDate < item.startDate)) {
      throw new CVError('invalidEndMonth');
    }
  }
  const changed = await store.cvs.update(cv.id, { ...cv, updatedAt: Date.now() });
  if (!changed) throw new CVError('missingCV');
}

export type DuplicateCVOptions = { untitledTitle: string; copySuffix: string };

export function duplicateCV(id: string, store: CarkitDB, options: DuplicateCVOptions = {
  untitledTitle: 'CV tanpa judul', copySuffix: ' (salinan)',
}): Promise<CV> {
  return store.transaction('rw', store.cvs, async () => {
    const source = await store.cvs.get(id);
    if (!source) throw new CVError('missingCopy');
    const suffix = options.copySuffix;
    const rekey = <T extends { id: string }>(items: T[] = []) =>
      items.map(item => ({ ...item, id: crypto.randomUUID() }));
    const copy: CV = {
      ...source, id: crypto.randomUUID(), title: (source.title.trim() || options.untitledTitle).slice(0, 20_000 - suffix.length) + suffix,
      updatedAt: Date.now(), experiences: rekey(source.experiences), educations: rekey(source.educations),
      projects: rekey(source.projects), certifications: rekey(source.certifications),
    };
    await store.cvs.add(copy);
    return copy;
  });
}

export type DeleteResult = { deleted: true } | { deleted: false; count: number };

export function deleteCV(id: string, confirmedCount: number, store: CarkitDB): Promise<DeleteResult> {
  return store.transaction('rw', store.cvs, store.applications, async () => {
    const linked = store.applications.where('cvId').equals(id);
    const count = await linked.count();
    if (count !== confirmedCount) return { deleted: false, count };
    const now = Date.now();
    await linked.modify(application => {
      delete application.cvId;
      application.updatedAt = now;
    });
    await store.cvs.delete(id);
    return { deleted: true };
  });
}