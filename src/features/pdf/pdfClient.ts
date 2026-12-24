import { pdfMessage } from './pdfMessages';
import type { PdfJob } from './pdfPolicy';
import type { PdfResult, PdfWorkerEvent } from './pdfProtocol';

export function startPdfJob(job: PdfJob, report: (event: PdfWorkerEvent) => void, update?: (event:{type:'preview'|'compressed';page:number;image:Blob})=>void) {
  const worker = job.kind === 'compress'
    ? new Worker(new URL('./pdfRaster.worker.ts', import.meta.url), { type: 'module' })
    : new Worker(new URL('./pdf.worker.ts', import.meta.url), { type: 'module' });
  let settled = false;
  let cancel = () => {};
  const result = new Promise<PdfResult>((resolve, reject) => {
    const finish = (complete: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      worker.terminate();
      complete();
    };
    const timeout = setTimeout(() => finish(() => reject(new Error(pdfMessage('tooSlow')))), 120_000);
    cancel = () => finish(() => reject(new DOMException(pdfMessage('cancelled'), 'AbortError')));
    worker.onmessage = ({ data }: MessageEvent<PdfWorkerEvent>) => {
      if (settled) return;
      if (data.type === 'progress') report(data);
      else if(update&&(data.type==='preview'||data.type==='compressed'))update(data);
      else if (data.type === 'error') finish(() => reject(new Error(data.message)));
      else if (data.type === 'complete' || data.type === 'inspected') finish(() => resolve(data));
    };
    const fail = () => finish(() => reject(new Error(pdfMessage('workerFailed'))));
    worker.onerror = fail;
    worker.onmessageerror = fail;
    try { worker.postMessage(job); } catch { fail(); }
  });
  return { result, cancel };
}
