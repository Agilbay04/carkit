import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { decodePDFRawStream, PDFDocument, PDFRawStream, StandardFonts } from 'pdf-lib';

// Resolve Vite-style extensionless TypeScript imports when testing on Node.
registerHooks({ resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes('/src/features/pdf/') && /^\.\/[\w.-]+$/.test(specifier) && !specifier.endsWith('.ts')) {
    return nextResolve(`${specifier}.ts`, context);
  }
  return nextResolve(specifier, context);
} });
const engine = () => import('../src/features/pdf/pdfCore.ts');
async function fixture(...widths) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const width of widths) {
    const page = doc.addPage([width, 400]);
    page.drawText(`Page ${width}`, { font, x: 20, y: 320 });
  }
  return await doc.save();
}
const file = (name, bytes) => new File([bytes], name, { type: 'application/pdf' });
const widths = async (output) => (await PDFDocument.load(output.bytes)).getPages().map(p => p.getWidth());

test('merges actual PDFs in the selected file order', async () => {
  const { runPdf } = await engine();
  const a = file('alpha.pdf', await fixture(210, 220));
  const b = file('beta.pdf', await fixture(330));
  const [output] = await runPdf({ kind: 'merge', files: [b, a] });
  assert.deepEqual(await widths(output), [330, 210, 220]);
  const decoded = (await PDFDocument.load(output.bytes)).getPages().map(page => {
    const refs = page.node.Contents();
    const stream = refs.lookup(0, PDFRawStream);
    return new TextDecoder().decode(decodePDFRawStream(stream).decode());
  });
  for (const [index, width] of [330, 210, 220].entries()) {
    assert.ok(decoded[index].includes(`<${Buffer.from(`Page ${width}`).toString('hex').toUpperCase()}> Tj`));
  }
});

test('extracts and reorders 1-based pages in a single PDF', async () => {
  const { runPdf } = await engine();
  const [output] = await runPdf({ kind: 'extract', files: [file('pages.pdf', await fixture(210, 220, 230, 240))], selection: '4, 1-2' });
  assert.deepEqual(await widths(output), [240, 210, 220]);
});

test('splits one PDF into distinct PDFs using semicolon-separated page groups', async () => {
  const { runPdf } = await engine();
  const results = await runPdf({ kind: 'split', files: [file('pages.pdf', await fixture(210, 220, 230, 240))], selection: '1-2; 4,3' });
  assert.deepEqual(await Promise.all(results.map(widths)), [[210, 220], [240, 230]]);
  assert.equal(new Set(results.map(x => x.name)).size, 2);
});

test('rejects invalid, out-of-range, and repeated pages', async () => {
  const { runPdf } = await engine();
  const files = [file('pages.pdf', await fixture(210, 220))];
  for (const selection of ['', '0', '3', '2-1', '1,1', '1,,2', '9e0', '1-99999999999999999']) {
    await assert.rejects(runPdf({ kind: 'extract', files, selection }), /halaman/i, selection);
  }
});

test('rejects arbitrary bytes even with a PDF MIME type and name', async () => {
  const { inspectPdfs } = await engine();
  await assert.rejects(inspectPdfs([file('invalid.pdf', 'not a pdf')]), /rusak|bukan PDF/i);
});

test('rejects encrypted and permission-restricted PDFs, even without an open password', async () => {
  const { locked, restricted } = await import('./pdf-encrypted-fixtures.mjs');
  const { inspectPdfs } = await engine();
  for (const bytes of [locked, restricted]) {
    await assert.rejects(inspectPdfs([file('protected.pdf', Buffer.from(bytes, 'base64'))]), /terkunci atau terenkripsi/);
  }
});

test('checks file counts, total input bytes and page limits', async () => {
  const { inspectPdfs, LIMITS, validateFiles } = await engine();
  assert.throws(() => validateFiles(Array(LIMITS.files + 1).fill({ size: 1 })), /file/i);
  assert.throws(() => validateFiles([{ size: LIMITS.fileBytes + 1 }]), /MiB/i);
  assert.throws(() => validateFiles(Array(3).fill({ size: LIMITS.fileBytes })), /MiB/i);
  const many = await PDFDocument.create();
  for (let i = 0; i <= LIMITS.pages; i++) many.addPage([100, 100]);
  await assert.rejects(inspectPdfs([file('many.pdf', await many.save())]), /halaman/i);
  many.removePage(LIMITS.pages);
  await assert.rejects(inspectPdfs([file('maximum.pdf', await many.save()), file('extra.pdf', await fixture(100))]), /halaman gabungan/i);
});

test('reports below 500 kB only for an actual result strictly under 500,000 bytes', async () => {
  const { compressionResult } = await import('../src/features/pdf/pdfRasterPolicy.ts');
  assert.deepEqual(compressionResult(800_000, 499_999), { underTarget: true, smaller: true });
  assert.deepEqual(compressionResult(800_000, 500_000), { underTarget: false, smaller: true });
  assert.deepEqual(compressionResult(50_000, 70_000), { underTarget: true, smaller: false });
});

test('caps raster allocation by side length and pixel area without changing page proportions', async () => {
  const { rasterScale, PRESETS } = await import('../src/features/pdf/pdfRasterPolicy.ts');
  const { LIMITS } = await engine();
  const scale = rasterScale(100_000, 30_000, PRESETS.sharp);
  const width = Math.ceil(100_000 * scale);
  const height = Math.ceil(30_000 * scale);
  assert.ok(width <= LIMITS.rasterDimension);
  assert.ok(width * height <= LIMITS.rasterPixels);
  assert.ok(Math.abs(width / height - 100_000 / 30_000) < .01);
  for (const size of [NaN, Infinity, 0, -2]) assert.throws(() => rasterScale(size, 100, PRESETS.sharp), /halaman/i);
  assert.ok(rasterScale(600, 800, PRESETS.sharp) > rasterScale(600, 800, PRESETS.small));
});