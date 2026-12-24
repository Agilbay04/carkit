import { EncryptedPDFError, PDFDocument } from 'pdf-lib';

import { detailPdfMessage, namedPdfMessage, pdfMessage } from './pdfMessages';
import { LIMITS, validateFiles, type PdfJob, type PdfOutput, type PdfInput, type Report } from './pdfPolicy';
export { LIMITS, validateFiles } from './pdfPolicy';

export async function openPdf(file: File) {
  try {
    return await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false, throwOnInvalidObject: true });
  } catch (error) {
    const locked = error instanceof EncryptedPDFError || (error instanceof Error && error.message.startsWith('Input document to `PDFDocument.load` is encrypted.'));
    const reason = pdfMessage(locked ? 'locked' : 'unreadable');
    throw new Error(namedPdfMessage(file.name, reason));
  }
}

function checkPageCount(name: string, pages: number, previous = 0) {
  if (!pages) throw new Error(pdfMessage('noPages', { name }));
  if (previous + pages > LIMITS.pages) throw new Error(pdfMessage('totalPages', { pages: LIMITS.pages }));
}

export async function inspectPdfs(files: File[], report: Report = () => {}) {
  validateFiles(files);
  const inputs: PdfInput[] = [];
  let total = 0;
  for (const file of files) {
    report(pdfMessage('checking', { index: inputs.length + 1, total: files.length }));
    const pages = (await openPdf(file)).getPageCount();
    checkPageCount(file.name, pages, total);
    total += pages;
    inputs.push({ name: file.name, pages });
  }
  return inputs;
}

function parseGroups(selection: string, pageCount: number, split: boolean) {
  const badSelection = () => new Error(pdfMessage('badSelection', { count: pageCount }));
  if (selection.length > LIMITS.pages * 10) throw badSelection();
  const groups = selection.split(';');
  if (groups.length > (split ? LIMITS.splitFiles : 1)) {
    throw new Error(split ? pdfMessage('tooManyParts', { count: LIMITS.splitFiles }) : pdfMessage('noGroups'));
  }
  const seen = new Set<number>();
  return groups.map(group => group.split(',').flatMap(segment => {
    const match = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(segment.trim());
    if (!match) throw badSelection();
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    if (from < 1 || to > pageCount || to < from) throw badSelection();
    return Array.from({ length: to - from + 1 }, (_, offset) => {
      const index = from - 1 + offset;
      if (seen.has(index)) throw badSelection();
      seen.add(index);
      return index;
    });
  }));
}

export function pdfStem(name: string) {
  return (name.replace(/\.pdf$/i, '').replace(/[\\/\u0000-\u001f\u007f]/g, '_').slice(0, 100) || 'dokumen');
}

export async function runPdf(job: Extract<PdfJob, { kind: 'extract' | 'split' }> | { kind: 'merge'; files: File[] }, report: Report = () => {}): Promise<PdfOutput[]> {
  validateFiles(job.files);
  if (job.kind === 'merge') {
    if (job.files.length < 2) throw new Error(pdfMessage('needTwo'));
    const dest = await PDFDocument.create();
    for (const [index, file] of job.files.entries()) {
      report(pdfMessage('merging', { index: index + 1, total: job.files.length }));
      const doc = await openPdf(file);
      checkPageCount(file.name, doc.getPageCount(), dest.getPageCount());
      for (const page of await dest.copyPages(doc, doc.getPageIndices())) dest.addPage(page);
    }
    return [await save(dest, 'gabungan.pdf', LIMITS.outputBytes)];
  }
  if (job.files.length !== 1) throw new Error(pdfMessage('needOne'));
  const [file] = job.files;
  const doc = await openPdf(file);
  checkPageCount(file.name, doc.getPageCount());
  if(job.kind==='extract'&&job.order){
   if(!job.order.length||new Set(job.order).size!==job.order.length||job.order.some(n=>!Number.isInteger(n)||n<1||n>doc.getPageCount()))throw new Error(pdfMessage('badSelection',{count:doc.getPageCount()}));
   const dest=await PDFDocument.create();
   for(const page of await dest.copyPages(doc,job.order.map(n=>n-1)))dest.addPage(page);
   return [await save(dest,`${pdfStem(file.name)}-pilihan.pdf`,LIMITS.outputBytes)];
  }
  if(job.kind==='split'&&job.groups){
   if(!job.groups.length||job.groups.length>LIMITS.splitFiles||job.groups.flat().some(n=>!Number.isInteger(n)||n<1||n>doc.getPageCount()))throw new Error(pdfMessage('badSelection',{count:doc.getPageCount()}));
   let remaining=LIMITS.outputBytes;
   const outputs:PdfOutput[]=[];
   for(const [index,group] of job.groups.entries()){
    if(!group.length)throw new Error(pdfMessage('badSelection',{count:doc.getPageCount()}));
    const dest=await PDFDocument.create();
    for(const page of await dest.copyPages(doc,group.map(n=>n-1)))dest.addPage(page);
    const output=await save(dest,`${pdfStem(file.name)}-bagian-${index+1}.pdf`,remaining);remaining-=output.bytes.length;outputs.push(output);
   }
   return outputs;
  }
  const groups = parseGroups(job.selection, doc.getPageCount(), job.kind === 'split');
  const outputs: PdfOutput[] = [];
  let remaining = LIMITS.outputBytes as number;
  for (const [index, group] of groups.entries()) {
    report(pdfMessage('building', { index: index + 1, total: groups.length }));
    const dest = await PDFDocument.create();
    for (const page of await dest.copyPages(doc, group)) dest.addPage(page);
    const suffix = job.kind === 'split' ? `bagian-${index + 1}` : 'pilihan';
    const output = await save(dest, `${pdfStem(file.name)}-${suffix}.pdf`, remaining);
    remaining -= output.bytes.length;
    outputs.push(output);
  }
  return outputs;
}

async function save(doc: PDFDocument, name: string, maxBytes: number): Promise<PdfOutput> {
  const bytes = await doc.save();
  if (bytes.length > maxBytes) throw new Error(pdfMessage('outputTooLarge', { size: LIMITS.outputBytes / (1024 * 1024) }));
  return { name, bytes: bytes.buffer instanceof ArrayBuffer ? bytes as Uint8Array<ArrayBuffer> : new Uint8Array(bytes) };
}
