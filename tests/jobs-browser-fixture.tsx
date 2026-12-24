import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import '@fontsource-variable/manrope/wght.css';
import '../src/styles.css';
import '../src/workspace.css';
import { LanguageProvider } from '../src/language';
import JobsPage from '../src/features/jobs/JobsPage';
import { db } from '../src/db';

/*
 * Test-only mount of the Job Tracker inside the app's own LanguageProvider.
 *
 * It renders exactly one thing, the JobsPage, and nothing else. In particular it contains no language control:
 * ID/EN is chosen only by the global navbar (App.tsx) in the real app, so the browser suite drives the same global
 * preference the navbar writes (`localStorage['carkit:bahasa']`) and never a feature-local switch.
 */
declare global {
  interface Window {
    jobsQa: { db: typeof db };
  }
}

window.jobsQa = { db };
createRoot(document.getElementById('root')!).render(
  <StrictMode><LanguageProvider><MemoryRouter initialEntries={['/lamaran']}>
    <main id="content" className="jobs-qa-main"><JobsPage /></main>
  </MemoryRouter></LanguageProvider></StrictMode>,
);
