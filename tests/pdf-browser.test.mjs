import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { degrees, PDFDict, PDFDocument, PDFName, PDFRawStream, StandardFonts } from 'pdf-lib';
import { createServer } from 'vite';

const chrome = process.env.CARKIT_CHROMIUM ?? process.env.CASTUD_CHROMIUM;

async function noisyFixture() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([500, 500]);
  const rgb = new Uint8Array(1000 * 1000 * 3);
  let seed = 1234;
  for (let i = 0; i < rgb.length; i++) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    rgb[i] = seed & 255;
  }
  const image = doc.context.flateStream(rgb, { Type: 'XObject', Subtype: 'Image', Width: 1000, Height: 1000,
    ColorSpace: 'DeviceRGB', BitsPerComponent: 8 });
  page.node.setXObject(PDFName.of('Photo'), doc.context.register(image));
  page.node.addContentStream(doc.context.register(doc.context.flateStream('q 500 0 0 500 0 0 cm /Photo Do Q')));
  return (await doc.save()).toBase64();
}

test('Chromium runs real PDF and raster workers with local inputs and can cancel', { skip: !chrome && 'Set CARKIT_CHROMIUM to a Chromium executable', timeout: 90_000 }, async () => {
  const profile = await mkdtemp(join(tmpdir(), 'castud-pdf-test-'));
  const server = await createServer({
    cacheDir: join(profile, 'vite-cache'), server: { host: '127.0.0.1', port: 0 },
    optimizeDeps: { include: ['pdf-lib', 'pdfjs-dist'] },
    plugins: [{ name: 'pdf-test-shell', configureServer(vite) {
      vite.middlewares.use('/__pdf_fixture', (_req, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end('<!doctype html><title>Local PDF fixture</title>');
      });
    } }],
  });
  const browser = spawn(chrome, ['--headless', '--no-sandbox', '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank']);
  let ws;
  try {
    await server.listen();
    const port = server.httpServer.address().port;
    let stderr = '';
    const browserPort = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(stderr || 'DevTools did not start')), 15_000);
      browser.once('error', error => { clearTimeout(timer); reject(error); });
      browser.once('exit', code => { clearTimeout(timer); reject(new Error(`Chromium exited ${code}: ${stderr}`)); });
      browser.stderr.on('data', chunk => {
        stderr += chunk;
        const match = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(stderr);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
    });
    const [tab] = await (await fetch(`http://127.0.0.1:${browserPort}/json/list`)).json();
    ws = new WebSocket(tab.webSocketDebuggerUrl);
    await once(ws, 'open');
    let id = 0;
    const pending = new Map();
    const requested = [];
    const events = new Map();
    ws.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.id && pending.has(message.id)) {
        const { resolve, reject } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
      if (message.method === 'Network.requestWillBeSent') requested.push(message.params.request);
      events.get(message.method)?.(message.params);
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const requestId = ++id;
      const timer = setTimeout(() => { pending.delete(requestId); reject(new Error(`${method} timed out`)); }, 45_000);
      pending.set(requestId, {
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); },
      });
      ws.send(JSON.stringify({ id: requestId, method, params }));
    });
    await Promise.all([send('Network.enable'), send('Page.enable')]);
    const loaded = new Promise(resolve => events.set('Page.loadEventFired', resolve));
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/__pdf_fixture` });
    await loaded;

    const input = await PDFDocument.create();
    const font = await input.embedFont(StandardFonts.Helvetica);
    const page = input.addPage([500, 650]);
    page.drawText('Sample text for PDF', { font, x: 30, y: 470, size: 28 });
    const rotated = input.addPage([300, 500]);
    rotated.setRotation(degrees(90));
    rotated.drawText('Rotated page', { font, x: 30, y: 200 });
    const bytes = (await input.save()).toBase64();
    const evaluation = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      const { startPdfJob } = await import('/src/features/pdf/pdfClient.ts');
      const file = new File([Uint8Array.fromBase64(${JSON.stringify(bytes)})], 'fixture.pdf', { type: 'application/pdf' });
      const done = report => event => { if (event.type === 'progress') report.push(event.message); };
      const inspect = await startPdfJob({ kind: 'inspect', files: [file] }, done([])).result;
      const reports = [];
      const result = await startPdfJob({ kind: 'compress', files: [file], preset: 'balanced' }, done(reports)).result;
      const job = startPdfJob({ kind: 'compress', files: [file], preset: 'sharp' }, event => {
        if (event.type === 'progress' && /halaman/.test(event.message)) job.cancel();
      });
      const cancelled = await job.result.then(() => '', error => error.name);
      return { inspect, reports, output: result.outputs[0].bytes.toBase64(), cancelled };
    })()` });
    assert.equal(evaluation.exceptionDetails, undefined, evaluation.exceptionDetails?.exception?.description);
    const result = evaluation.result.value;
    assert.equal(result.inspect.inputs[0].pages, 2);
    assert.equal(result.reports.filter(message => /halaman/i.test(message)).length, 2);
    assert.equal(result.cancelled, 'AbortError');
    const output = await PDFDocument.load(Buffer.from(result.output, 'base64'));
    assert.deepEqual(output.getPages().map(p => p.getSize()), [{ width: 500, height: 650 }, { width: 500, height: 300 }]);
    assert.ok(Buffer.from(result.output, 'base64').length < 500_000);
    const imageKey = output.getPage(0).node.Resources().lookup(PDFName.of('XObject'), PDFDict).keys()[0];
    const jpeg = output.getPage(0).node.Resources().lookup(PDFName.of('XObject'), PDFDict).lookup(imageKey, PDFRawStream).getContents().toBase64();
    const rendered = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      const image = await createImageBitmap(new Blob([Uint8Array.fromBase64(${JSON.stringify(jpeg)})], { type: 'image/jpeg' }));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, image.width, image.height).data;
      return data.filter((value, index) => index % 4 === 0 && value < 128).length;
    })()` });
    assert.ok(rendered.result.value > 1_000, 'raster output preserves visible text as pixels, not blank pages');

    const noisy = await noisyFixture();
    const comparison = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      const { startPdfJob } = await import('/src/features/pdf/pdfClient.ts');
      const file = new File([Uint8Array.fromBase64(${JSON.stringify(noisy)})], 'texture.pdf');
      const sizes = {};
      for (const preset of ['sharp', 'balanced', 'small']) {
        const { outputs } = await startPdfJob({ kind: 'compress', files: [file], preset }, () => {}).result;
        sizes[preset] = outputs[0].bytes.byteLength;
      }
      return sizes;
    })()` });
    assert.equal(comparison.exceptionDetails, undefined, comparison.exceptionDetails?.exception?.description);
    const sizes = comparison.result.value;
    assert.ok(sizes.sharp > 500_000 && sizes.sharp > sizes.balanced && sizes.balanced > sizes.small, JSON.stringify(sizes));
    assert.ok(sizes.small < 500_000, JSON.stringify(sizes));

    // Exercise the integrated lazy route and real download URL, not only the worker client.
    const run = async expression => {
      const evaluation = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression });
      assert.equal(evaluation.exceptionDetails, undefined, evaluation.exceptionDetails?.exception?.description);
      return evaluation.result.value;
    };
    const waitFor = async (expression, description) => {
      for (let i = 0; i < 180; i++) {
        if (await run(`Boolean(${expression})`)) return;
        await delay(50);
      }
      assert.fail(`${description}: ${await run('document.body.innerText')}`);
    };
    await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/#/pdf` });
    await waitFor('document.querySelector(".pdf-tools h1")?.textContent === "Alat PDF"', 'PDF route opens');
    assert.equal(await run('window.innerWidth'), 360);
    assert.equal(await run('document.documentElement.scrollWidth === document.documentElement.clientWidth'), true);
    assert.equal(await run('document.documentElement.dataset.theme'), 'dark');
    await run(`document.querySelector('.pdf-modern-controls select').value = 'compress';
      document.querySelector('.pdf-modern-controls select').dispatchEvent(new Event('change', { bubbles: true }))`);
    await waitFor('document.querySelector(".pdf-modern-controls select:nth-of-type(1)")', 'Raster controls');
    await run(`(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.fromBase64(${JSON.stringify(bytes)})], 'fixture.pdf', { type: 'application/pdf' }));
      const input = document.querySelector('.pdf-modern-controls input[type=file]'); input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitFor('document.querySelector(".pdf-result a[download]")', 'Download link appears');
    await waitFor('document.querySelectorAll(".pdf-compare img").length === 2', 'Original and raster previews');
    assert.equal(await run('document.querySelector(".pdf-result a").download'), 'fixture-raster.pdf');
    const blob = await run(`(async () => {
      window.testPdfUrl = document.querySelector('.pdf-result a').href;
      return new Uint8Array(await (await fetch(window.testPdfUrl)).arrayBuffer()).toBase64();
    })()`);
    assert.equal((await PDFDocument.load(Buffer.from(blob, 'base64'))).getPageCount(), 2);
    await run(`(() => {
      const select = document.querySelector('.pdf-modern-controls select'); select.value = 'split';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitFor('!document.querySelector(".pdf-result") && document.querySelector(".pdf-modern-controls select").value === "split"', 'Changing operation clears prior results');
    assert.equal(await run(`fetch(window.testPdfUrl).then(() => 'still live', () => 'revoked')`), 'revoked');
    assert.ok(requested.every(({ url, method }) => (url.startsWith(`http://127.0.0.1:${port}/`) || url.startsWith('blob:')) && method === 'GET'));
  } finally {
    ws?.close();
    await server.close();
    if (browser.pid && browser.exitCode === null && browser.signalCode === null) {
      const exited = once(browser, 'exit');
      browser.kill('SIGTERM');
      await exited;
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 4 });
  }
});