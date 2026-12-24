import { useMemo } from 'react';
import { useLanguage } from '../../language';
import { cvText, fillCVText, type CVKey } from './cv-text';

export type CVT = {
  (key: CVKey): string;
  fill: (key: CVKey, values: Readonly<Record<string, string | number>>) => string;
};

/** Bound only to the app-wide navbar preference; CV never mounts a language control of its own. */
export function useCVLanguage() {
  const { lang } = useLanguage();
  return useMemo(() => {
    const t = ((key: CVKey) => cvText(lang)[key]) as CVT;
    t.fill = (key, values) => fillCVText(lang, key, values);
    return { lang, t };
  }, [lang]);
}
