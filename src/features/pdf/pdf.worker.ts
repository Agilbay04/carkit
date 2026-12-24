import { inspectPdfs, runPdf } from './pdfCore';
import type { PdfJob } from './pdfPolicy';
import { handlePdfJob } from './pdfProtocol';

handlePdfJob<Exclude<PdfJob, { kind: 'compress' }>>(async (job, report) => {
  if (job.kind === 'inspect') return { type: 'inspected', inputs: await inspectPdfs(job.files, report) };
  return { type: 'complete', outputs: await runPdf(job, report) };
});
