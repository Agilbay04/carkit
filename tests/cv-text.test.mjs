import test from 'node:test';
import assert from 'node:assert/strict';

test('CV copy has complete ID/EN entries and preserves dynamic values', async () => {
  const { cvDictionary, fillCVText, cvDocumentCount, linkedApplicationCount } = await import('../src/features/cv/cv-text.ts');
  assert.deepEqual(Object.keys(cvDictionary.id), Object.keys(cvDictionary.en));
  for (const key of Object.keys(cvDictionary.id)) {
    assert.ok(cvDictionary.id[key].trim(), `missing ID copy: ${key}`);
    assert.ok(cvDictionary.en[key].trim(), `missing EN copy: ${key}`);
    const slots = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
    assert.deepEqual(slots(cvDictionary.id[key]), slots(cvDictionary.en[key]), `interpolation mismatch: ${key}`);
  }
  assert.equal(fillCVText('en', 'Hapus {label} {number}', { label: 'skill', number: 2 }), 'Remove skill 2');
  assert.equal(fillCVText('en', 'Nama lengkap'), 'Full name');
  assert.equal(fillCVText('id', 'Nama lengkap'), 'Nama lengkap');
  assert.equal(cvDocumentCount('en', 1), '1 CV');
  assert.equal(cvDocumentCount('en', 2), '2 CVs');
  assert.equal(cvDocumentCount('id', 2), '2 CV');
  assert.equal(linkedApplicationCount('en', 1), '1 linked application.');
  assert.equal(linkedApplicationCount('en', 0), '0 linked applications.');
  assert.equal(linkedApplicationCount('id', 1), '1 lamaran tertaut.');
});

test('CV validation errors are localized at display time without changing their ID defaults', async () => {
  const { CVError } = await import('../src/features/cv/errors.js');
  const { cvErrorMessage } = await import('../src/features/cv/cv-text.ts');
  const error = new CVError('invalidLink');
  assert.equal(error.message, 'Gunakan alamat HTTP atau HTTPS lengkap untuk setiap tautan.');
  assert.equal(cvErrorMessage(error, 'id'), error.message);
  assert.equal(cvErrorMessage(error, 'en'), 'Enter a full HTTP or HTTPS address for each link.');
  assert.equal(cvErrorMessage(error.message, 'en'), 'Enter a full HTTP or HTTPS address for each link.');
  assert.equal(cvErrorMessage('QuotaExceededError', 'en'), 'Check your browser storage, then try again.');
  assert.equal(cvErrorMessage('QuotaExceededError', 'id'), 'Periksa penyimpanan browser, lalu coba lagi.');
});
