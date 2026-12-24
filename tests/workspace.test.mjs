import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('the local-first workspace has an Indonesian entry page and real data settings route', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8').catch(() => '');
  assert.match(html, /lang="id"/);
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /path="\/data" element=\{<DataSettings\/>\}/);
});
