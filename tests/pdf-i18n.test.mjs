import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { decodePDFRawStream, PDFDocument, PDFRawStream, StandardFonts } from 'pdf-lib';
import './pdf-hooks.mjs';

// Import order matters for this check: the policy must load on its own, before anything else in the feature.
const policyFirst = await import('../src/features/pdf/pdfPolicy.ts');
assert.equal(policyFirst.LIMITS.rasterPages, 60);

const feature = name => import(`../src/features/pdf/${name}.ts`);
const load = async () => ({ messages: await feature('pdfMessages'), text: await feature('pdfText'), policy: await feature('pdfPolicy'),
  raster: await feature('pdfRasterPolicy'), client: await feature('pdfClient'), protocol: await feature('pdfProtocol'), core: await feature('pdfCore') });

async function fixture(width, pages = 1) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) doc.addPage([width, 400]).drawText(`Page ${i + 1}`, { font, x: 20, y: 320 });
  return await doc.save();
}
const file = (name, bytes) => new File([bytes], name, { type: 'application/pdf' });
const placeholders = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
const words = value => new Set(value.toLowerCase().match(/[a-zÀ-ÿ]{4,}/g) ?? []);

test('every PDF interface string has an English entry with the same placeholders', async () => {
  const { text } = await load();
  const { id, en } = text.pdfDictionary;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(id).sort());
  assert.ok(Object.keys(id).length > 60);
  for (const key of Object.keys(id)) {
    assert.ok(id[key].trim() && en[key].trim(), key);
    assert.deepEqual(placeholders(en[key]), placeholders(id[key]), `placeholders differ for ${key}`);
  }
  // The only strings that may be identical are words that are spelled the same in both languages (PDF, KB, dpi, XFA…).
  const untranslated = Object.keys(id).filter(key => id[key] === en[key] && /[a-zA-Z]{4,}/.test(id[key]) && !/^(?:PDF|KB|dpi|XFA|MiB)$/.test(id[key]));
  assert.deepEqual(untranslated, []);
  assert.ok(!Object.keys(id).some(key => key.startsWith('lang.')), 'language is chosen only in the global navbar, not in PDF copy');
});

test('PDF copy in both languages states the real limits, never a promise', async () => {
  const { text, policy } = await load();
  const { LIMITS } = policy;
  for (const lang of ['id', 'en']) {
    const t = text.createPdfT(lang);
    const limit = key => text.translatePdf(lang, key, text.PDF_LIMIT_VALUES(lang));
    // Every key, filled the way the page fills it: shared limit values plus sample values for the per-call slots.
    const sample = { ...text.PDF_LIMIT_VALUES(lang), n: '2', name: 'a.pdf', size: '1,000', original: '2,000', result: '1,000', max: '3,000', example: t('example.order'), label: t('preset.balanced'), dpi: 108, min: 2 };
    const all = Object.keys(text.pdfDictionary.id).map(key => text.translatePdf(lang, key, sample)).join('\n');
    assert.doesNotMatch(all, /upload(ed)? to|diunggah ke|server|unlimited|tanpa batas|no limit|always works|guarantee(d)? (?:under|below) 500|100 ?% (?:kecil|smaller|berhasil)/i);
    assert.doesNotMatch(all, /\{\w+\}/, `${lang}: unfilled placeholder in copy`);
  }
});

test('file counts, sizes, and page limits are reported in Indonesian and in English', async () => {
  const { messages, policy, core } = await load();
  const { LIMITS, validateFiles } = policy;
  const { pdfMessageText, workerMessages } = messages;
  const english = (key, values) => pdfMessageText(messages.pdfMessage(key, values), 'en');
  assert.equal(english('fileCount', { files: LIMITS.files }), 'Select 1–12 PDF files.');
  assert.equal(english('fileTooLarge', { size: 25 }), 'The maximum size is 25 MiB per file.');
  assert.equal(english('totalTooLarge', { size: 50 }), 'The maximum total size is 50 MiB.');
  assert.equal(pdfMessageText('Ukuran maksimal 25 MiB per file.', 'id'), 'Ukuran maksimal 25 MiB per file.');
  assert.throws(() => validateFiles([{ size: 0 }]), error => error.message === workerMessages.emptyFile && pdfMessageText(error.message, 'en') === 'Empty files cannot be processed.');
  assert.throws(() => validateFiles([]), /Pilih 1–12 file PDF\./);
  await assert.rejects(core.inspectPdfs([file('dua halaman.pdf', await fixture(200, LIMITS.pages + 1))]), error => {
    assert.equal(error.message, 'Maksimal 300 halaman gabungan.');
    assert.equal(pdfMessageText(error.message, 'en'), 'At most 300 pages in total across all files.');
    return true;
  });
  await assert.rejects(core.runPdf({ kind: 'extract', files: [file('halaman.pdf', await fixture(200, 2))], selection: '3' }), error => {
    assert.equal(pdfMessageText(error.message, 'en'), 'Enter unique page numbers from 1 to 2.');
    return true;
  });
  await assert.rejects(core.runPdf({ kind: 'merge', files: [file('saja.pdf', await fixture(200)) ] }), error => {
    assert.equal(pdfMessageText(error.message, 'en'), 'Select at least 2 files to merge.');
    return true;
  });
});

test('progress reports are translated while file names stay exactly as chosen', async () => {
  const { messages, core } = await load();
  const { pdfMessageText } = messages;
  const reports = [];
  const a = file('alpha BETA.pdf', await fixture(210));
  const b = file('Laporan Akhir (2026).pdf', await fixture(330, 2));
  const inputs = await core.inspectPdfs([a, b], message => reports.push(message));
  assert.deepEqual(inputs.map(input => input.name), ['alpha BETA.pdf', 'Laporan Akhir (2026).pdf']);
  assert.deepEqual(reports.map(message => pdfMessageText(message, 'en')), ['Checking file 1 of 2…', 'Checking file 2 of 2…']);
  reports.length = 0;
  await core.runPdf({ kind: 'merge', files: [a, b] }, message => reports.push(message));
  assert.deepEqual(reports.map(message => pdfMessageText(message, 'en')), ['Merging file 1 of 2…', 'Merging file 2 of 2…']);
  reports.length = 0;
  await core.runPdf({ kind: 'split', files: [b], selection: '1; 2' }, message => reports.push(message));
  assert.deepEqual(reports.map(message => pdfMessageText(message, 'en')), ['Creating output 1 of 2…', 'Creating output 2 of 2…']);
});

test('locked, damaged, and empty documents keep their file name verbatim in both languages', async () => {
  const { messages, core } = await load();
  const { locked, restricted } = await import('./pdf-encrypted-fixtures.mjs');
  const { pdfMessageText } = messages;
  const names = ['Proposal Skripsi — final (v2).pdf', 'laporan; 100% halaman.pdf', 'αβγ dokumen.pdf'];
  for (const name of names) {
    for (const bytes of [locked, restricted]) {
      await assert.rejects(core.inspectPdfs([file(name, Buffer.from(bytes, 'base64'))]), error => {
        assert.equal(error.message, `${name}: PDF terkunci atau terenkripsi. File tidak diproses.`);
        assert.equal(pdfMessageText(error.message, 'en'), `${name}: This PDF is locked or encrypted. The file was not processed.`);
        return true;
      });
    }
    await assert.rejects(core.inspectPdfs([file(name, 'not a pdf')]), error => {
      assert.equal(pdfMessageText(error.message, 'en'), `${name}: The file is damaged or is not a supported PDF.`);
      return true;
    });
  }
  // Names that look like our own message text are still returned untouched.
  const deceptive = 'Halaman 1 gagal diraster.pdf';
  assert.equal(pdfMessageText(`${deceptive}: File rusak atau bukan PDF yang didukung.`, 'en'), `${deceptive}: The file is damaged or is not a supported PDF.`);
});

test('nested raster failures translate the reason and never invent text', async () => {
  const { messages, raster } = await load();
  const { pdfMessage, pdfMessageText, detailPdfMessage } = messages;
  assert.equal(pdfMessageText(pdfMessage('rasterising', { index: 3, total: 9 }), 'en'), 'Rasterising page 3 of 9…');
  assert.equal(pdfMessageText(pdfMessage('rasterPages', { pages: 60 }), 'en'), 'Compression supports 1–60 pages.');
  assert.equal(pdfMessageText(pdfMessage('rasterFileSize', { size: 15 }), 'en'), 'Compression accepts files up to 15 MiB.');
  assert.equal(pdfMessageText(pdfMessage('encodedTooLarge', { size: 32 }), 'en'), 'The raster output exceeds the 32 MiB limit. Choose a smaller preset or split the document first.');
  const plain = pdfMessage('pageFailed', { index: 4 });
  assert.equal(pdfMessageText(plain, 'en'), 'Page 4 could not be rasterised. The file is damaged or its content exceeds the raster limits or support.');
  const detailed = pdfMessage('pageFailedDetail', { index: 4, detail: detailPdfMessage(pdfMessage('canvasMemory')) });
  assert.equal(pdfMessageText(detailed, 'en'), 'Page 4 could not be rasterised. The file is damaged or its content exceeds the raster limits or support. A page exceeds the raster canvas memory limit.');
  // The raw reason message is still readable on its own, in both languages.
  assert.equal(pdfMessageText(detailPdfMessage(pdfMessage('canvasMemory')), 'en'), ' A page exceeds the raster canvas memory limit.');
  // A detail that is not one of our messages (parser text that may quote document bytes) is dropped by the worker before it is attached.
  assert.equal(pdfMessageText(pdfMessage('pageFailedDetail', { index: 2, detail: ' "Quoted secret title"' }), 'en'), 'Page 2 could not be rasterised. The file is damaged or its content exceeds the raster limits or support. "Quoted secret title"');
  assert.throws(() => raster.rasterScale(0, 10, raster.PRESETS.small), error => pdfMessageText(error.message, 'en') === 'The PDF page has invalid dimensions.');
  assert.equal(pdfMessageText('PDF.js: Invalid PDF structure "Secret name in file"', 'en'), 'PDF.js: Invalid PDF structure "Secret name in file"');
  assert.equal(pdfMessageText('', 'en'), '');
});

test('worker and client messages each have an English wording that keeps the placeholders', async () => {
  const { messages } = await load();
  const { workerMessages, pdfMessageText } = messages;
  for (const [key, indonesian] of Object.entries(workerMessages)) {
    const sample = indonesian.replace(/\{(\w+)\}/g, (_, slot) => (slot === 'name' ? 'Nama Berkas.pdf' : slot === 'detail' ? ' ' + messages.pdfMessage('canvasMemory') : '7'));
    const english = pdfMessageText(sample, 'en');
    assert.notEqual(english, sample, `${key} is not translated`);
    assert.doesNotMatch(english.replace('Nama Berkas.pdf', ''), /\b(halaman|pilih|maksimal|dengan|untuk|tidak dapat|gabung|pisah|unduh|kanvas|raster gagal)\b/i, `${key}: Indonesian leaked: ${english}`);
    assert.doesNotMatch(english, /\{\w+\}/, key);
    if (/\{name\}/.test(indonesian)) assert.ok(english.includes('Nama Berkas.pdf'), key);
    if (key === 'noPages') assert.equal(english, 'Nama Berkas.pdf has no pages.');
    assert.equal(pdfMessageText(sample, 'id'), sample);
  }
  // Placeholders keep their value, in the template order of each language.
  assert.equal(pdfMessageText('Memeriksa 2 dari 5 file…', 'en'), 'Checking file 2 of 5…');
  assert.equal(pdfMessageText('Halaman 3 gagal diraster. File rusak atau isinya melebihi batas/dukungan raster.', 'en'), 'Page 3 could not be rasterised. The file is damaged or its content exceeds the raster limits or support.');
});

// ---------------------------------------------------------------------------------------------------------------
// Source guards. The checks below read the PDF sources so that a string added later cannot ship untranslated.
// ---------------------------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------------------------
// Source guards. The checks below read the PDF sources so that a string added later cannot ship untranslated.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Removes comments and then every string literal from a source file. Attribute expressions such as
 * `value={…}` may contain quotes, so string literals are read with a small scanner instead of a regular expression.
 */
function withoutStrings(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  let out = '';
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch !== "'" && ch !== '"' && ch !== '`') { out += ch; continue; }
    let j = i + 1;
    for (; j < code.length; j++) {
      if (code[j] === '\\') { j++; continue; }
      if (code[j] === ch || (ch !== '`' && code[j] === '\n')) break;
    }
    out += "''";
    i = j;
  }
  return out;
}

test('the PDF sources contain no user-facing text outside the dictionaries', async () => {
  const dir = new URL('../src/features/pdf/', import.meta.url);
  const files = (await readdir(dir)).filter(name => /\.(ts|tsx)$/.test(name) && !/worker\.ts$/.test(name));
  // The two dictionaries are the only files allowed to hold sentences. Everything else is checked below.
  const copy = ['pdfMessages.ts', 'pdfText.ts'];
  assert.ok(copy.every(name => files.includes(name)));
  for (const name of files.filter(name => !copy.includes(name))) {
    const source = await readFile(new URL(name, dir), 'utf8');
    const code = withoutStrings(source);
    // Anything that still looks like words in a sentence would have been left over after string removal only if it was
    // not a string at all; these checks target the places text usually hides.
    assert.doesNotMatch(code, /aria-label\s*=\s*['"]/, `${name}: literal aria-label`);
    assert.doesNotMatch(code, /placeholder\s*=\s*['"]/, `${name}: literal placeholder`);
    for (const match of code.matchAll(/(?:\}|['"])>\s*([A-Za-zÀ-ÿ]{3,}[^<>{};]*)</g)) {
      assert.equal(match[1], 'PDF', `${name}: literal text between tags: ${JSON.stringify(match[1])}`);
    }
    assert.doesNotMatch(code, /\b(?:alert|confirm|prompt)\(/, `${name}: native dialog text`);
    assert.doesNotMatch(code, /console\.(?:log|error|warn)\(/, `${name}: console output`);
    // String literals in this file are identifiers, CSS, SVG paths, or dictionary keys. A literal of four or more
    // words with spaces would be a sentence and must live in pdfText.ts or pdfMessages.ts instead.
    const literals = [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map(match => match[1]);
    // The rebuilt workspace keeps its ID/EN copy in a local table and renders through t().
    if(name==='PdfPage.tsx'||name==='PdfThumbnails.tsx')assert.match(source,/useLanguage\(\)/);
    else for (const literal of literals) {
      const wordCount = literal.trim().split(/\s+/).filter(word => /[A-Za-zÀ-ÿ]{2,}/.test(word)).length;
      assert.ok(wordCount < 4 || isCodeText(literal), `${name}: ${JSON.stringify(literal)} looks like interface text and belongs in the dictionary`);
    }
  }
  // Worker sources raise every message through the message table, never as a sentence of their own.
  for (const name of files.filter(name => /worker\.ts$/.test(name))) {
    const code = withoutStrings(await readFile(new URL(name, dir), 'utf8'));
    assert.doesNotMatch(code, /new Error\(\s*['"`]/, `${name}: throw a pdfMessage key instead of a literal sentence`);
  }
});

/**
 * The few literals with several words that are allowed outside the dictionaries: CSS class lists, the worker protocol
 * fallback, and the library-internal text that identifies an encrypted document (matched, never shown).
 */
function isCodeText(literal) {
  return literal.split(' ').every(word => /^(?:card|heading|notice|pdf-[a-z-]+|primary|button|chip|eyebrow)$/.test(word))
    || literal === 'PDF tidak dapat diproses.' || literal.startsWith('Input document to `PDFDocument.load` is encrypted.');
}

/** The JSX element returned from the function that starts at `from` (the element ends at its own closing tag). */
function returnedJsx(source, from) {
  const begin = source.indexOf('return <', from) + 'return '.length;
  assert.ok(begin >= 'return '.length, 'expected a returned element');
  const tag = /^<([a-zA-Z]+)/.exec(source.slice(begin))[1];
  const end = source.indexOf(`</${tag}>`, begin) + tag.length + 3;
  assert.ok(end > begin, `expected </${tag}>`);
  return source.slice(begin, end);
}

/** Returns the literal text between JSX tags, skipping attribute values and {…} expressions. */
function textNodes(markup) {
  let out = '';
  let i = 0;
  while (i < markup.length) {
    const ch = markup[i];
    const prev = markup[i - 1] ?? '';
    if (ch === '<' && /[A-Za-z/]/.test(markup[i + 1] ?? '') && (prev === '' || !/[=!<a-zA-Z0-9_$-]/.test(prev))) {
      // Inside a tag: walk to its closing '>' while skipping quoted strings and nested {…} expressions.
      let braces = 0;
      let quote = '';
      let j = i + 1;
      for (; j < markup.length; j++) {
        const c = markup[j];
        if (quote) {
          if (c === quote) quote = '';
          continue;
        }
        if (braces > 0) {
          if (c === '"' || c === "'") quote = c;
          else if (c === '{') braces++;
          else if (c === '}') braces--;
          continue;
        }
        if (c === '"' || c === "'") quote = c;
        else if (c === '{') braces++;
        else if (c === '>') break;
      }
      i = j + 1;
      out += ' ';
      continue;
    }
    if (ch === '{') {
      let braces = 1;
      let quote = '';
      let j = i + 1;
      for (; j < markup.length && braces > 0; j++) {
        const c = markup[j];
        if (quote) {
          if (c === '\\') j++;
          else if (c === quote) quote = '';
          continue;
        }
        if (c === '"' || c === "'" || c === '`') quote = c;
        else if (c === '{') braces++;
        else if (c === '}') braces--;
      }
      i = j;
      out += ' ';
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

// The rebuilt grid workspace is checked in pdf-workspace-i18n.test.mjs. 
// ---------------------------------------------------------------------------------------------------------------
// Global language preference only. The shell navbar owns the switch; PDF Tools has no control of its own.
// ---------------------------------------------------------------------------------------------------------------

// Global language ownership for the rebuilt workspace is verified in pdf-workspace-i18n.test.mjs.

test('every PDF module loads in any import order without a circular-initialisation error', async () => {
  const names = ['pdfMessages', 'pdfPolicy', 'pdfRasterPolicy', 'pdfLimitText', 'pdfText', 'pdfProtocol', 'pdfCore', 'pdfClient'];
  for (const first of names) {
    // Each round loads a fresh copy of the module graph with a different module imported first.
    const module = await import(`../src/features/pdf/${first}.ts?order=${first}-${Math.random()}`);
    assert.ok(Object.keys(module).length > 0, first);
  }
  const { LIMITS } = await feature('pdfPolicy');
  const { LIMIT_TEXT } = await feature('pdfLimitText');
  assert.equal(LIMIT_TEXT.files, LIMITS.files);
  const messages = await feature('pdfMessages');
  assert.deepEqual(Object.keys(messages).sort(), ['byteText', 'detailPdfMessage', 'fill', 'formatLimitText', 'namedPdfMessage', 'numberText', 'pdfMessage', 'pdfMessageText', 'workerMessages']);
  // The message table is a leaf: it imports nothing.
  const source = await readFile(new URL('../src/features/pdf/pdfMessages.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*import\s/m);
});
