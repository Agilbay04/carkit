import { useMemo } from 'react';
import { useLanguage, type Language } from '../../language';
import { LIMIT_TEXT } from './pdfLimitText';
import { fill, numberText, type PdfLang } from './pdfMessages';
import { LIMITS } from './pdfPolicy';
import { TARGET_BYTES } from './pdfRasterPolicy';

export type { PdfLang };

/*
 * PDF Tools copy lives here. `id` is the default language and the keys are readable message ids; `en` must list every key
 * (`satisfies Record<PdfKey, string>` turns a missing translation into a compile error, and tests/pdf-i18n.test.mjs
 * asserts parity and placeholder agreement at runtime). Limit numbers are written as `{files}`, `{pages}`… and filled
 * from LIMITS, so the text cannot disagree with the code. File names never pass through this dictionary.
 */
const id = {
  'page.eyebrow': 'DOKUMEN',
  'page.title': 'Alat PDF',
  'page.intro': 'Gabung, pilih urutan halaman, pisah, atau kompres PDF. File diproses di perangkat ini, tanpa diunggah atau disimpan oleh aplikasi.',
  'page.private': 'File PDF tidak diunggah dan tidak masuk penyimpanan maupun cadangan data.',

  'controls.heading': 'Siapkan dokumen',
  'field.operation': 'Operasi',
  'mode.merge': 'Gabung PDF',
  'mode.extract': 'Ekstrak / urutkan',
  'mode.split': 'Pisah PDF',
  'mode.compress': 'Kompresi raster',
  'mode.merge.action': 'Gabung PDF',
  'mode.extract.action': 'Ekstrak / urutkan',
  'mode.split.action': 'Pisah PDF',
  'mode.compress.action': 'Kompresi raster',
  'action.busy': 'Memproses…',
  'action.cancel': 'Batalkan',

  'field.filesMany': 'Pilih file PDF',
  'field.fileOne': 'Pilih satu file PDF',
  'picker.emptyMany': 'Belum ada file dipilih',
  'picker.emptyOne': 'Belum ada file dipilih',
  'picker.oneChosen': '1 file dipilih',
  'picker.manyChosen': '{n} file dipilih',
  'picker.busy': 'Sedang memeriksa file…',
  'help.filesMany': 'Pilih {min}–{max} file, maksimal {fileMiB} MiB per file dan {totalMiB} MiB total. Pilihan baru mengganti daftar.',
  'help.fileOne': 'Satu file PDF, maksimal {fileMiB} MiB. Pilihan baru mengganti daftar.',

  'list.heading': 'File terpilih',
  'list.summaryOne': '{n} file · {bytes} byte',
  'list.summaryMany': '{n} file · total {bytes} byte',
  'list.pageCountOne': '1 halaman',
  'list.pageCountMany': '{n} halaman',
  'list.fileSize': '{size} byte',
  'list.moveUp': 'Naikkan {name}',
  'list.moveDown': 'Turunkan {name}',
  'list.moveUpTitle': 'Geser ke atas',
  'list.moveDownTitle': 'Geser ke bawah',
  'list.remove': 'Hapus {name}',
  'list.removeLabel': 'Hapus',

  'hint.oneFile': 'Pilih satu file PDF atau hapus file lain dari daftar.',
  'hint.needSelection': 'Isi pembagian halaman terlebih dahulu.',
  'hint.addMany': 'Tambahkan minimal 2 file untuk mulai menggabung.',
  'hint.addOne': 'Tambahkan satu file PDF untuk melanjutkan.',
  'hint.needTwo': 'Tambahkan satu file lagi untuk mulai menggabung.',

  'field.split': 'Pembagian halaman',
  'field.order': 'Urutan halaman hasil',
  'placeholder.split': 'Misalnya 1-2; 3,5',
  'placeholder.order': 'Misalnya 4,1-2',
  'example.split': 'misalnya 1-2; 3,5',
  'example.order': 'misalnya 4,1-2',
  'help.split': 'Pisahkan PDF hasil dengan titik koma ({example}). Maksimal {max} bagian.',
  'help.order': 'Pisahkan dengan koma; gunakan tanda hubung untuk rentang ({example}).',
  'help.available': 'Halaman yang tersedia: 1–{pages}. Jangan ulangi nomor halaman.',

  'field.preset': 'Kualitas raster',
  'preset.sharp': 'Tajam',
  'preset.balanced': 'Seimbang',
  'preset.small': 'Kecil',
  'preset.option': '{label} (hingga {dpi} dpi)',
  'help.preset': 'Resolusi lebih tinggi menghasilkan teks lebih jelas, tetapi file lebih besar.',
  'warning.rasterTitle': 'Perubahan tidak bisa dibatalkan.',
  'warning.rasterBody': 'Raster membuat PDF dari gambar. Teks tidak lagi bisa dicari atau disalin; tautan, formulir, dan aksesibilitas bisa hilang.',
  'warning.rasterTarget': 'Ukuran di bawah {target} KB tidak dijamin.',
  'error.rasterTooBig': 'Untuk kompresi, gunakan PDF maksimal {size} MiB dan {pages} halaman.',
  'error.pageTooLong': 'Pilihan halaman terlalu panjang. Persingkat hingga {max} karakter.',

  'status.starting': 'Menyiapkan worker PDF…',
  'status.readyOne': '{n} file siap diproses.',
  'status.readyMany': '{n} file siap diproses.',
  'status.doneOne': '{n} PDF siap diunduh.',
  'status.doneMany': '{n} PDF siap diunduh.',

  'limits.heading': 'Batas dan keamanan',
  'limits.files': 'Jumlah dan ukuran file',
  'limits.filesValue': '1–{files} file, maksimal {fileMiB} MiB per file',
  'limits.total': 'Total masukan',
  'limits.totalValue': '{totalMiB} MiB dan {pages} halaman',
  'limits.output': 'Hasil',
  'limits.outputValue': 'Total {outputMiB} MiB; pisah maksimal {parts} bagian',
  'limits.raster': 'Kompresi raster',
  'limits.rasterValue': 'Maksimal {rasterMiB} MiB, {rasterPages} halaman, sisi hingga {maxSide} px, {pixels} piksel per halaman, serta dibatasi memori kanvas',
  'limits.target': 'Target kompresi',
  'limits.targetValue': '{target} KB berarti {bytes} byte',
  'limits.failure': 'Jika gagal, gunakan file lebih kecil atau bagi PDF terlebih dahulu.',
  'limits.locked': 'PDF terkunci atau terenkripsi ditolak dan tidak diproses.',
  'limits.signatures': 'Hasil olahan tidak mempertahankan keabsahan tanda tangan digital; simpan dokumen asli.',
  'limits.downloads': 'Unduhan disimpan sebagai file baru dan tidak menimpa file asli.',
  'limits.offline': 'Semua pemrosesan berjalan di browser ini, juga tanpa internet. Tidak ada file yang dikirim.',

  'result.heading': 'Hasil PDF',
  'result.countOne': '{n} file hasil',
  'result.countMany': '{n} file hasil',
  'result.compare': 'Asli: {original} byte. Hasil: {result} byte.',
  'result.underTarget': 'Di bawah {target} KB.',
  'result.notUnderTarget': 'Tidak di bawah {target} KB.',
  'result.notSmaller': 'Hasil tidak lebih kecil dari file asli.',
  'result.fileSize': '{size} byte',
  'result.download': 'Unduh PDF',
  'result.downloadLabel': 'Unduh {name}',
  'result.note': 'Hasil adalah file baru; dokumen asli tidak diubah.',
} as const;

export type PdfKey = keyof typeof id;
export type PdfText = Readonly<Record<PdfKey, string>>;

const en = {
  'page.eyebrow': 'DOCUMENTS',
  'page.title': 'PDF Tools',
  'page.intro': 'Merge, reorder, split, or compress PDFs. Files are processed on this device and are never uploaded or stored by the app.',
  'page.private': 'PDF files are not uploaded and are kept out of this app’s storage and backups.',

  'controls.heading': 'Prepare documents',
  'field.operation': 'Operation',
  'mode.merge': 'Merge PDFs',
  'mode.extract': 'Extract / reorder',
  'mode.split': 'Split PDF',
  'mode.compress': 'Raster compression',
  'mode.merge.action': 'Merge PDFs',
  'mode.extract.action': 'Extract / reorder',
  'mode.split.action': 'Split PDF',
  'mode.compress.action': 'Compress (raster)',
  'action.busy': 'Processing…',
  'action.cancel': 'Cancel',

  'field.filesMany': 'Choose PDF files',
  'field.fileOne': 'Choose one PDF file',
  'picker.emptyMany': 'No files chosen yet',
  'picker.emptyOne': 'No file chosen yet',
  'picker.oneChosen': '1 file chosen',
  'picker.manyChosen': '{n} files chosen',
  'picker.busy': 'Checking files…',
  'help.filesMany': 'Choose {min}–{max} files, up to {fileMiB} MiB each and {totalMiB} MiB in total. A new choice replaces the list.',
  'help.fileOne': 'One PDF file, up to {fileMiB} MiB. A new choice replaces the list.',

  'list.heading': 'Selected files',
  'list.summaryOne': '{n} file · {bytes} bytes',
  'list.summaryMany': '{n} files · {bytes} bytes in total',
  'list.pageCountOne': '1 page',
  'list.pageCountMany': '{n} pages',
  'list.fileSize': '{size} bytes',
  'list.moveUp': 'Move {name} up',
  'list.moveDown': 'Move {name} down',
  'list.moveUpTitle': 'Move up',
  'list.moveDownTitle': 'Move down',
  'list.remove': 'Remove {name}',
  'list.removeLabel': 'Remove',

  'hint.oneFile': 'Choose one PDF file, or remove the others from the list.',
  'hint.needSelection': 'Enter the page selection first.',
  'hint.addMany': 'Add at least 2 files to start merging.',
  'hint.addOne': 'Add one PDF file to continue.',
  'hint.needTwo': 'Add one more file to start merging.',

  'field.split': 'Page split',
  'field.order': 'Resulting page order',
  'placeholder.split': 'For example 1-2; 3,5',
  'placeholder.order': 'For example 4,1-2',
  'example.split': 'for example 1-2; 3,5',
  'example.order': 'for example 4,1-2',
  'help.split': 'Separate the resulting PDFs with semicolons ({example}). At most {max} parts.',
  'help.order': 'Separate with commas; use a hyphen for a range ({example}).',
  'help.available': 'Available pages: 1–{pages}. Do not repeat a page number.',

  'field.preset': 'Raster quality',
  'preset.sharp': 'Sharp',
  'preset.balanced': 'Balanced',
  'preset.small': 'Small',
  'preset.option': '{label} (up to {dpi} dpi)',
  'help.preset': 'A higher resolution keeps text clearer, but makes the file larger.',
  'warning.rasterTitle': 'This cannot be undone.',
  'warning.rasterBody': 'Rasterising rebuilds the PDF from images. Text can no longer be searched or copied, and links, forms, and accessibility may be lost.',
  'warning.rasterTarget': 'A size under {target} KB is not guaranteed.',
  'error.rasterTooBig': 'To compress, use a PDF of at most {size} MiB and {pages} pages.',
  'error.pageTooLong': 'The page selection is too long. Shorten it to {max} characters.',

  'status.starting': 'Starting the PDF worker…',
  'status.readyOne': '{n} file is ready to process.',
  'status.readyMany': '{n} files are ready to process.',
  'status.doneOne': '{n} PDF is ready to download.',
  'status.doneMany': '{n} PDFs are ready to download.',

  'limits.heading': 'Limits and safety',
  'limits.files': 'Files and size',
  'limits.filesValue': '1–{files} files, up to {fileMiB} MiB each',
  'limits.total': 'Total input',
  'limits.totalValue': '{totalMiB} MiB and {pages} pages',
  'limits.output': 'Output',
  'limits.outputValue': '{outputMiB} MiB in total; splits make up to {parts} parts',
  'limits.raster': 'Raster compression',
  'limits.rasterValue': 'At most {rasterMiB} MiB, {rasterPages} pages, {maxSide} px per side and {pixels} pixels per page, plus a canvas memory cap',
  'limits.target': 'Compression target',
  'limits.targetValue': '{target} KB means {bytes} bytes',
  'limits.failure': 'If processing fails, use a smaller file or split the PDF first.',
  'limits.locked': 'Locked or encrypted PDFs are refused and not processed.',
  'limits.signatures': 'Processed output does not keep digital signatures valid; keep the original document.',
  'limits.downloads': 'Downloads are saved as new files and never overwrite the originals.',
  'limits.offline': 'All processing runs in this browser, offline included. No file is ever sent anywhere.',

  'result.heading': 'PDF results',
  'result.countOne': '{n} output file',
  'result.countMany': '{n} output files',
  'result.compare': 'Original: {original} bytes. Result: {result} bytes.',
  'result.underTarget': 'Under {target} KB.',
  'result.notUnderTarget': 'Not under {target} KB.',
  'result.notSmaller': 'The result is not smaller than the original file.',
  'result.fileSize': '{size} bytes',
  'result.download': 'Download PDF',
  'result.downloadLabel': 'Download {name}',
  'result.note': 'Results are new files; your original documents are left unchanged.',
} as const satisfies Record<PdfKey, string>;

export const pdfDictionary: Readonly<Record<PdfLang, PdfText>> = { id, en };

export type PdfValues = Readonly<Record<string, string | number>>;

/** Interface text for `lang` with `{name}` placeholders filled from `values`; unknown slots stay visible. */
export function translatePdf(lang: PdfLang, key: PdfKey, values?: PdfValues): string {
  const table = pdfDictionary[lang] ?? id;
  const template = table[key] ?? id[key];
  return values ? fill(template, values) : template;
}

/** Non-React lookup for one language (tests, reports). */
export function createPdfT(lang: PdfLang): ((key: PdfKey, values?: PdfValues) => string) {
  return (key, values) => translatePdf(lang, key, values);
}

export type PdfTranslator = {
  lang: PdfLang;
  t: (key: PdfKey, values?: PdfValues) => string;
  /** Key lookup with the shared limit values always available, plus any call-specific values. */
  limit: (key: PdfKey, values?: PdfValues) => string;
};

/** Placeholder values shared by limit and help text, derived from LIMITS (never typed in by hand). */
export function PDF_LIMIT_VALUES(lang: PdfLang): Record<string, string | number> {
  return {
    files: LIMIT_TEXT.files, fileMiB: LIMIT_TEXT.fileMiB, totalMiB: LIMIT_TEXT.inputMiB, pages: LIMIT_TEXT.pages,
    outputMiB: LIMIT_TEXT.outputMiB, parts: LIMIT_TEXT.splitFiles, size: LIMIT_TEXT.rasterFileMiB, side: LIMIT_TEXT.rasterDimension,
    rasterPages: LIMIT_TEXT.rasterPages, rasterMiB: LIMIT_TEXT.rasterFileMiB, maxSide: LIMIT_TEXT.rasterDimension,
    target: LIMIT_TEXT.targetLabel, bytes: numberText(TARGET_BYTES, lang), min: 2, max: LIMITS.files,
    pixels: lang === 'en' ? numberText(LIMITS.rasterPixels, lang) : LIMIT_TEXT.rasterPixels,
  };
}

/**
 * Translator bound to the app-wide language. The language is chosen only in the shell navbar and read here from
 * `useLanguage()`; this feature has no control of its own and never writes the preference. Indonesian is the default.
 */
export function usePdfText(): PdfTranslator {
  const { lang: current } = useLanguage();
  const lang: PdfLang = current === 'en' ? 'en' : 'id';
  return useMemo(() => {
    const t = createPdfT(lang);
    return {
      lang,
      t,
      limit: (key, values) => t(key, { ...PDF_LIMIT_VALUES(lang), ...values }),
    };
  }, [lang]);
}
