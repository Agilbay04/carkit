import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/*
 * Development/QA harness for the Job Tracker only. It mounts the real JobsPage inside the real LanguageProvider,
 * with the real global styles, so localization and form styling can be exercised in isolation:
 *
 *   node_modules/.bin/vite --config tests/jobs-browser.config.ts --configLoader runner
 *
 * It is never part of the production build (the build uses vite.config.ts) and is driven by tests/jobs-browser.mjs.
 */
export default {
  configFile: false,
  cacheDir: process.env.JOBS_QA_CACHE ?? 'node_modules/.cache/jobs-browser-harness',
  optimizeDeps: { entries: ['tests/jobs-browser-fixture.html'] },
  plugins: [react(), tailwindcss()],
  server: { host: '127.0.0.1', port: Number(process.env.JOBS_QA_PORT ?? 4327), strictPort: true },
};
