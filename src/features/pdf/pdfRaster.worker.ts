import { PDFDocument, PDFName } from 'pdf-lib';
import { getDocument, PDFWorker } from 'pdfjs-dist';
import parserUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';
import { openPdf, pdfStem } from './pdfCore';
import { detailPdfMessage, pdfMessage } from './pdfMessages';
import { LIMITS, validateFiles, type PdfJob } from './pdfPolicy';
import { PRESETS, rasterSize } from './pdfRasterPolicy';
import { handlePdfJob } from './pdfProtocol';

// Only bundled library resources are fetched. Neither documents nor URLs from documents are sent.
const assetUrls = import.meta.glob<string>([
  '/node_modules/pdfjs-dist/cmaps/*.bcmap',
  '/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}',
  '/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm',
], { eager: true, query: '?url', import: 'default' });
const assets = new Map(Object.entries(assetUrls).map(([key, url]) => [key.split('/').at(-1)!, url]));
let resourceUnavailable = false;

class LocalBinaryDataFactory {
  async fetch({ filename }: { filename: string }) {
    try {
      const path = assets.get(filename);
      if (!path) throw new Error(pdfMessage('assetMissing'));
      const url = new URL(path, self.location.href);
      if (url.origin !== self.location.origin && url.protocol !== 'data:') throw new Error(pdfMessage('assetRemote'));
      const response = await fetch(url, { credentials: 'omit', redirect: 'error' });
      if (!response.ok) throw new Error(pdfMessage('assetFailed'));
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      resourceUnavailable = true;
      throw error;
    }
  }
}

type Surface = { canvas: OffscreenCanvas | null; context: OffscreenCanvasRenderingContext2D | null };
class BoundedCanvasFactory {
  private bytes = 0;
  private readonly sizes = new WeakMap<OffscreenCanvas, number>();

  private checkSize(canvas: OffscreenCanvas, width: number, height: number) {
    const areaBytes = width * height * 4;
    const next = this.bytes - (this.sizes.get(canvas) ?? 0) + areaBytes;
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 ||
        width > LIMITS.rasterDimension || height > LIMITS.rasterDimension || next > LIMITS.rasterInternalBytes) {
      throw new Error(pdfMessage('canvasMemory'));
    }
    this.bytes = next;
    this.sizes.set(canvas, areaBytes);
  }

  create(width: number, height: number): Surface {
    const canvas = new OffscreenCanvas(1, 1);
    this.checkSize(canvas, width, height);
    canvas.width = width;
    canvas.height = height;
    return { canvas, context: canvas.getContext('2d') };
  }

  reset({ canvas }: Surface, width: number, height: number) {
    if (!canvas) throw new Error(pdfMessage('canvasMissing'));
    this.checkSize(canvas, width, height);
    canvas.width = width;
    canvas.height = height;
  }

  getNoAlphaContext(canvas: OffscreenCanvas) { return canvas.getContext('2d', { alpha: false }); }

  destroy(surface: Surface) {
    const { canvas } = surface;
    if (!canvas) return;
    this.bytes -= this.sizes.get(canvas) ?? 0;
    this.sizes.delete(canvas);
    canvas.width = canvas.height = 0;
    surface.canvas = surface.context = null;
  }
}

// SVG-backed filters require the DOM; fail on those effects rather than silently flatten incorrectly.
class WorkerFilterFactory {
  addFilter() { throw new Error(pdfMessage('colourFilter')); }
  addAlphaFilter() { throw new Error(pdfMessage('alphaFilter')); }
  addLuminosityFilter() { throw new Error(pdfMessage('luminosityFilter')); }
  addKnockoutFilter() { throw new Error(pdfMessage('knockoutFilter')); }
  destroy() {}
}

async function checkRasterFile(file: File) {
  const doc = await openPdf(file); // Never hand encrypted or permission-protected files to the raster parser.
  const pages = doc.getPageCount();
  if (!pages || pages > LIMITS.rasterPages) throw new Error(pdfMessage('rasterPages', { pages: LIMITS.rasterPages }));
  if (doc.catalog.getAcroForm()?.dict.has(PDFName.of('XFA'))) throw new Error(pdfMessage('xfa'));
  return pages;
}

handlePdfJob<Extract<PdfJob, { kind: 'compress' }>>(async ({ files, preset }, report) => {
  validateFiles(files);
  if (files.length !== 1) throw new Error(pdfMessage('needOne'));
  const [file] = files;
  if (file.size > LIMITS.rasterFileBytes) throw new Error(pdfMessage('rasterFileSize', { size: LIMITS.rasterFileBytes / (1024 * 1024) }));
  if (typeof OffscreenCanvas === 'undefined' || typeof OffscreenCanvas.prototype.convertToBlob !== 'function') {
    throw new Error(pdfMessage('noOffscreen'));
  }
  report(pdfMessage('checkingRaster'));
  const pageCount = await checkRasterFile(file);
  const settings = PRESETS[preset];
  const port = new Worker(parserUrl, { type: 'module' });
  const worker = PDFWorker.create({ port });
  const load = getDocument({
    data: await file.arrayBuffer(), worker, stopAtErrors: true, disableWorkerRendering: true,
    disableFontFace: true, useSystemFonts: false, useWorkerFetch: false,
    BinaryDataFactory: LocalBinaryDataFactory, CanvasFactory: BoundedCanvasFactory, FilterFactory: WorkerFilterFactory,
    maxImageSize: 12_000_000, canvasMaxAreaInBytes: LIMITS.rasterInternalBytes,
  });
  try {
    const source = await load.promise;
    if (source.numPages !== pageCount) throw new Error(pdfMessage('inconsistentPages'));
    const dest = await PDFDocument.create();
    let totalPixels = 0;
    let totalBytes = 0;
    const scope=self as unknown as {postMessage:(event:unknown,transfer?:Transferable[])=>void};
    for (let n = 1; n <= pageCount; n++) {
      report(pdfMessage('rasterising', { index: n, total: pageCount }));
      const page = await source.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const {width,height}=rasterSize(base.width,base.height,settings);
      const viewport = page.getViewport({ scale: Math.min(width/base.width,height/base.height) });
      // Scale exactly to the allocated canvas even when PDF dimensions are not integer pixels.
      const pixels = width * height;
      totalPixels += pixels;
      if (pixels > LIMITS.rasterPixels || totalPixels > LIMITS.rasterTotalPixels) {
        throw new Error(pdfMessage('pixelLimit'));
      }
      const canvas = new OffscreenCanvas(width, height);
      try {
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error(pdfMessage('noContext'));
        if(n===1){
         const thumbnail=new OffscreenCanvas(Math.max(1,Math.round(base.width*Math.min(1,700/base.width,700/base.height))),Math.max(1,Math.round(base.height*Math.min(1,700/base.width,700/base.height))));
         const tc=thumbnail.getContext('2d',{alpha:false})!;const tv=page.getViewport({scale:Math.min(700/base.width,700/base.height)});
         await page.render({canvas:null,canvasContext:tc as unknown as CanvasRenderingContext2D,viewport:tv,background:'#ffffff'}).promise;
         scope.postMessage({type:'preview',page:n,image:await thumbnail.convertToBlob({type:'image/jpeg',quality:.85})});thumbnail.width=thumbnail.height=0;
        }
        try {
          // PDF.js's public types name the DOM context; its renderer also handles OffscreenCanvas contexts.
          await page.render({ canvas: null, canvasContext: context as unknown as CanvasRenderingContext2D, viewport,
            transform: [width / viewport.width, 0, 0, height / viewport.height, 0, 0], background: '#ffffff' }).promise;
        } catch (error) {
          // Only our own memory/support messages are echoed; parser text can echo document bytes and is dropped.
          const known = error instanceof Error ? error.message : '';
          const detail = known.includes('memori') || known.includes('didukung') ? detailPdfMessage(known) : '';
          throw new Error(pdfMessage('pageFailed', { index: n, detail }));
        }
        // PDF.js can substitute fonts after a failed fetch. Avoid delivering an altered page as success.
        if (resourceUnavailable) throw new Error(pdfMessage('assetUnavailable'));
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: settings.quality });
        if (blob.type !== 'image/jpeg') throw new Error(pdfMessage('noJpeg'));
        totalBytes += blob.size;
        if (totalBytes > LIMITS.rasterEncodedBytes) throw new Error(pdfMessage('encodedTooLarge', { size: LIMITS.rasterEncodedBytes / (1024 * 1024) }));
        if(n===1)scope.postMessage({type:'compressed',page:n,image:blob});
        const image = await dest.embedJpg(await blob.arrayBuffer());
        dest.addPage([base.width, base.height]).drawImage(image, { x: 0, y: 0, width: base.width, height: base.height });
      } finally {
        canvas.width = canvas.height = 0;
        page.cleanup();
      }
    }
    const bytes = await dest.save();
    return { type: 'complete', outputs: [{ name: `${pdfStem(file.name)}-raster.pdf`, bytes: bytes.buffer instanceof ArrayBuffer ? bytes as Uint8Array<ArrayBuffer> : new Uint8Array(bytes) }] };
  } finally {
    try { await load.destroy(); } finally { worker.destroy(); port.terminate(); }
  }
});