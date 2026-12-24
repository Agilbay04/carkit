/*
 * Worker, validation, and client messages. Indonesian is the source text and doubles as the message code, so workers
 * keep posting the same sentences and the page renders them in the language that is on screen right now. Placeholders
 * are written in the Indonesian template and matched literally; a captured value is either shown verbatim (a file name)
 * or translated through this same table (a nested reason). Nothing here rewrites a file name.
 */
export const workerMessages = {
  locked: 'PDF terkunci atau terenkripsi. File tidak diproses.',
  unreadable: 'File rusak atau bukan PDF yang didukung.',
  noPages: 'Berkas {name} tidak memiliki halaman.',
  totalPages: 'Maksimal {pages} halaman gabungan.',
  checking: 'Memeriksa {index} dari {total} file…',
  badSelection: 'Masukkan nomor halaman unik dari 1 sampai {count}.',
  tooManyParts: 'Maksimal {count} hasil pisah.',
  noGroups: 'Gunakan koma untuk mengurutkan halaman.',
  needTwo: 'Pilih minimal 2 file untuk digabung.',
  merging: 'Menggabungkan file {index} dari {total}…',
  needOne: 'Pilih tepat satu file PDF.',
  building: 'Membuat hasil {index} dari {total}…',
  outputTooLarge: 'Hasil melebihi batas total {size} MiB. Pilih lebih sedikit halaman atau file.',
  fileCount: 'Pilih 1–{files} file PDF.',
  emptyFile: 'File kosong tidak dapat diproses.',
  fileTooLarge: 'Ukuran maksimal {size} MiB per file.',
  totalTooLarge: 'Ukuran total maksimal {size} MiB.',
  tooSlow: 'Pemrosesan terlalu lama. Coba file atau pilihan halaman yang lebih kecil.',
  cancelled: 'Pemrosesan dibatalkan.',
  workerFailed: 'Worker PDF tidak dapat berjalan. Coba browser yang mendukung worker atau file lebih kecil.',
  notPdf: 'PDF tidak dapat diproses.',
  badDimensions: 'Dimensi halaman PDF tidak valid.',
  badProportions: 'Proporsi halaman melebihi batas raster.',
  assetMissing: 'Sumber daya raster ini tidak tersedia.',
  assetRemote: 'Sumber daya raster harus lokal.',
  assetFailed: 'Sumber daya raster gagal dimuat.',
  canvasMemory: 'Halaman melebihi batas memori kanvas raster.',
  canvasMissing: 'Kanvas raster tidak tersedia.',
  colourFilter: 'Filter warna PDF ini tidak didukung untuk kompresi.',
  alphaFilter: 'Masker transparansi PDF ini tidak didukung untuk kompresi.',
  luminosityFilter: 'Masker luminans PDF ini tidak didukung untuk kompresi.',
  knockoutFilter: 'Grup transparansi PDF ini tidak didukung untuk kompresi.',
  rasterPages: 'Kompresi mendukung 1–{pages} halaman.',
  xfa: 'Formulir XFA tidak didukung untuk kompresi.',
  rasterFileSize: 'Kompresi menerima file maksimal {size} MiB.',
  noOffscreen: 'Browser ini tidak mendukung kompresi raster di worker. Gabung dan pisah tetap tersedia.',
  checkingRaster: 'Memeriksa file untuk kompresi…',
  inconsistentPages: 'Jumlah halaman tidak konsisten; file mungkin rusak.',
  rasterising: 'Meraster halaman {index} dari {total}…',
  pixelLimit: 'PDF melebihi batas piksel raster. Pilih preset lebih kecil atau pisahkan dokumen.',
  noContext: 'Kanvas raster 2D tidak tersedia.',
  pageFailed: 'Halaman {index} gagal diraster. File rusak atau isinya melebihi batas/dukungan raster.',
  pageFailedDetail: 'Halaman {index} gagal diraster. File rusak atau isinya melebihi batas/dukungan raster.{detail}',
  assetUnavailable: 'Aset lokal untuk kompresi belum tersedia. Muat ulang aplikasi saat online lalu coba lagi.',
  noJpeg: 'Browser tidak dapat mengodekan gambar JPEG.',
  encodedTooLarge: 'Hasil raster melebihi batas {size} MiB. Pilih preset lebih kecil atau pisahkan dokumen.',
} as const;

export type WorkerMessageKey = keyof typeof workerMessages;
type WorkerValues = Readonly<Record<string, string | number>>;

const english: Record<WorkerMessageKey, string> = {
  locked: 'This PDF is locked or encrypted. The file was not processed.',
  unreadable: 'The file is damaged or is not a supported PDF.',
  noPages: '{name} has no pages.',
  totalPages: 'At most {pages} pages in total across all files.',
  checking: 'Checking file {index} of {total}…',
  badSelection: 'Enter unique page numbers from 1 to {count}.',
  tooManyParts: 'At most {count} split outputs.',
  noGroups: 'Use commas to list the page order.',
  needTwo: 'Select at least 2 files to merge.',
  merging: 'Merging file {index} of {total}…',
  needOne: 'Select exactly one PDF file.',
  building: 'Creating output {index} of {total}…',
  outputTooLarge: 'The output exceeds the {size} MiB total limit. Choose fewer pages or files.',
  fileCount: 'Select 1–{files} PDF files.',
  emptyFile: 'Empty files cannot be processed.',
  fileTooLarge: 'The maximum size is {size} MiB per file.',
  totalTooLarge: 'The maximum total size is {size} MiB.',
  tooSlow: 'Processing took too long. Try smaller files or a shorter page selection.',
  cancelled: 'Processing was cancelled.',
  workerFailed: 'The PDF worker could not run. Try a browser that supports workers, or use a smaller file.',
  notPdf: 'The PDF could not be processed.',
  badDimensions: 'The PDF page has invalid dimensions.',
  badProportions: 'The page proportions exceed the raster limit.',
  assetMissing: 'This raster resource is not available.',
  assetRemote: 'Raster resources must be local.',
  assetFailed: 'A raster resource failed to load.',
  canvasMemory: 'A page exceeds the raster canvas memory limit.',
  canvasMissing: 'The raster canvas is not available.',
  colourFilter: 'This PDF’s colour filters are not supported for compression.',
  alphaFilter: 'This PDF’s transparency masks are not supported for compression.',
  luminosityFilter: 'This PDF’s luminosity masks are not supported for compression.',
  knockoutFilter: 'This PDF’s transparency groups are not supported for compression.',
  rasterPages: 'Compression supports 1–{pages} pages.',
  xfa: 'XFA forms are not supported for compression.',
  rasterFileSize: 'Compression accepts files up to {size} MiB.',
  noOffscreen: 'This browser cannot run raster compression in a worker. Merge and split are still available.',
  checkingRaster: 'Checking the file for compression…',
  inconsistentPages: 'The page count is inconsistent; the file may be damaged.',
  rasterising: 'Rasterising page {index} of {total}…',
  pixelLimit: 'This PDF exceeds the raster pixel limit. Choose a smaller preset or split the document first.',
  noContext: 'The 2D raster canvas is not available.',
  pageFailed: 'Page {index} could not be rasterised. The file is damaged or its content exceeds the raster limits or support.',
  pageFailedDetail: 'Page {index} could not be rasterised. The file is damaged or its content exceeds the raster limits or support.{detail}',
  assetUnavailable: 'Local compression assets are not available yet. Reload the app while online, then try again.',
  noJpeg: 'The browser cannot encode JPEG images.',
  encodedTooLarge: 'The raster output exceeds the {size} MiB limit. Choose a smaller preset or split the document first.',
};

// Templates shared by more than one call site.
const combined = {
  named: { id: '{name}: {reason}', en: '{name}: {reason}' },
  detail: { id: ' {reason}', en: ' {reason}' },
} as const;

const englishReasons: Record<string, string> = { 'batas/dukungan raster': 'raster limits or support' };
/** Placeholders whose value is shown exactly as captured instead of being looked up in the message table. */
const verbatimSlots: ReadonlySet<string> = new Set(['name']);

export function fill(template: string, values: WorkerValues = {}): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** Indonesian message text with `{name}` placeholders filled in; this is what workers throw and report. */
export function pdfMessage(key: WorkerMessageKey, values?: WorkerValues): string {
  return fill(workerMessages[key], values);
}

/** `{name}: {reason}` and ` {reason}` are the only templates built from other messages. */
export function namedPdfMessage(name: string, reason: string): string {
  return fill(combined.named.id, { name, reason });
}
export function detailPdfMessage(reason: string): string {
  return fill(combined.detail.id, { reason });
}

export type PdfLang = 'id' | 'en';
// Each `{slot}` matches any characters, so captured values are handled with String.replace's `$&`-safe function form.
function escapeText(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
type Pattern = { re: RegExp; slots: string[]; indonesian: string };
const patterns = new Map<string, Pattern>();
function pattern(indonesian: string): Pattern {
  const cached = patterns.get(indonesian);
  if (cached) return cached;
  const slots: string[] = [];
  const source = escapeText(indonesian).replace(/\\\{(\w+)\\\}/g, (_, slot: string) => { slots.push(slot); return '([\\s\\S]+)'; });
  const built = { re: new RegExp(`^${source}$`), slots, indonesian };
  patterns.set(indonesian, built);
  return built;
}

/**
 * Translated text when `message` matches `indonesian` exactly, otherwise null. `depth` is the nesting level: a captured
 * value is only looked up in the message table at the next level, so a file name can never be rewritten.
 */
function matchEnglish(message: string, indonesian: string, template: string, depth: number): string | null {
  const { re, slots } = pattern(indonesian);
  const match = re.exec(message);
  if (!match) return null;
  const values: Record<string, string> = {};
  slots.forEach((slot, index) => {
    const value = match[index + 1] ?? '';
    values[slot] = verbatimSlots.has(slot) ? value : translateWorkerMessage(value, 'en', depth);
  });
  return fill(template, values);
}

function translateWorkerMessage(message: string, lang: PdfLang, depth: number): string {
  if (lang === 'id' || !message) return message;
  if (Object.prototype.hasOwnProperty.call(englishReasons, message)) return englishReasons[message];
  if (message.startsWith(' ')) {
    // Nested " {reason}" detail, or a lone leading-space string that is echoed unchanged.
    const detail = matchEnglish(message, combined.detail.id, combined.detail.en, depth + 1);
    if (detail !== null) return detail;
    return message;
  }
  // Longer templates first, so a detailed failure is not mistaken for the plain one.
  const keys = (Object.keys(workerMessages) as WorkerMessageKey[]).sort((a, b) => workerMessages[b].length - workerMessages[a].length);
  for (const key of keys) {
    const translated = matchEnglish(message, workerMessages[key], english[key], depth + 1);
    if (translated !== null) return translated;
  }
  // "{name}: {reason}": the first capture is the file name and is never looked up.
  const named = matchEnglish(message, combined.named.id, combined.named.en, depth + 1);
  if (named !== null) return named;
  return message;
}

/**
 * Shows a worker/validation/client message in `lang`. Messages that are not part of the table (for example text thrown
 * by a browser library) and every file name inside them are returned unchanged.
 */
export function pdfMessageText(message: string, lang: PdfLang): string {
  return translateWorkerMessage(message, lang, 0);
}

const localeOf: Record<PdfLang, string> = { id: 'id-ID', en: 'en-US' };
export function numberText(value: number, lang: PdfLang): string {
  return value.toLocaleString(localeOf[lang]);
}
/** Exact byte count; never rounded. English uses the singular for exactly one byte. */
export function byteText(bytes: number, lang: PdfLang): string {
  return lang === 'en' ? `${numberText(bytes, lang)} ${bytes === 1 ? 'byte' : 'bytes'}` : `${numberText(bytes, lang)} byte`;
}

/*
 * `pdfMessages` is a leaf module: it has no imports, so policy, core, workers, and the page can all depend on it in any
 * order. `LIMIT_TEXT` below is only a formatter; the numbers themselves are passed in from LIMITS and TARGET_BYTES by
 * pdfLimitText.ts, so interface copy can never disagree with the code.
 */
const mib = (bytes: number) => bytes / (1024 * 1024);
const numberLabel = (value: number) => value.toLocaleString('id-ID');
export type PdfLimits = {
  files: number; fileBytes: number; inputBytes: number; pages: number; splitFiles: number; outputBytes: number;
  rasterPages: number; rasterFileBytes: number; rasterDimension: number; rasterPixels: number;
};
export function formatLimitText(limits: PdfLimits, targetBytes: number) {
  return {
    files: limits.files,
    fileMiB: numberLabel(mib(limits.fileBytes)),
    inputMiB: numberLabel(mib(limits.inputBytes)),
    pages: limits.pages,
    splitFiles: limits.splitFiles,
    outputMiB: numberLabel(mib(limits.outputBytes)),
    rasterPages: limits.rasterPages,
    rasterFileMiB: numberLabel(mib(limits.rasterFileBytes)),
    rasterDimension: limits.rasterDimension,
    rasterPixels: numberLabel(limits.rasterPixels),
    targetLabel: numberLabel(targetBytes / 1000),
    targetBytes: numberLabel(targetBytes),
  } as const;
}
export type LimitText = ReturnType<typeof formatLimitText>;
