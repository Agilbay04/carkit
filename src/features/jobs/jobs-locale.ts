import { useMemo } from 'react';
import { useLanguage, type Language } from '../../language';
import { fillJobsText, jobsText, type JobsKey, type JobsLanguage, type JobsValues } from './jobs-text';

export type JobsT = {
  (key: JobsKey): string;
  fill: (key: JobsKey, values: JobsValues) => string;
};

export function createJobsT(lang: JobsLanguage): JobsT {
  const t = ((key: JobsKey) => jobsText(lang)[key]) as JobsT;
  t.fill = (key, values) => fillJobsText(lang, key, values);
  return t;
}

/**
 * Feature translator bound to the app-wide language (`useLanguage().lang`, Indonesian by default). All Job Tracker
 * components read `t` from here, so the one ID/EN control in the global navbar (App.tsx) re-renders this feature in
 * the new language. The Job Tracker has no language control of its own and never calls `setLang`.
 */
export function useJobsText(): { lang: Language; t: JobsT } {
  const { lang } = useLanguage();
  return useMemo(() => ({ lang, t: createJobsT(lang === 'en' ? 'en' : 'id') }), [lang]);
}
