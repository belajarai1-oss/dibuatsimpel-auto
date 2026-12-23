import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForDebugger(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page');
        if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await sleep(150);
  }
  throw new Error('Timed out waiting for Chrome DevTools');
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  const args = process.argv.slice(2);
  const mode = args[0]; // 'pdf' or 'png'
  const inputHtml = path.resolve(args[1]);
  const outputPath = path.resolve(args[2]);
  const width = parseInt(args[3] || '1080', 10);
  const height = parseInt(args[4] || '1080', 10);

  if (!mode || !inputHtml || !outputPath) {
    console.error('Usage: node render_chrome.mjs <pdf|png> <input.html> <output> [width] [height]');
    process.exit(1);
  }

  const port = 9222 + Math.floor(Math.random() * 500);
  const userDataDir = path.join(path.dirname(outputPath), `.chrome_tmp_${port}`);
  fs.mkdirSync(userDataDir, { recursive: true });

  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--disable-extensions',
      '--allow-file-access-from-files',
      '--font-render-hinting=none',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let client;
  try {
    const wsUrl = await waitForDebugger(port);
    client = new CDPClient(wsUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('Runtime.enable');

    if (mode === 'png') {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
    } else {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 794,
        height: 1123,
        deviceScaleFactor: 1,
        mobile: false,
      });
    }

    const loadDone = new Promise((resolve) => {
      client.on('Page.loadEventFired', resolve);
    });

    const url = pathToFileURL(inputHtml).href;
    await client.send('Page.navigate', { url });
    await loadDone;

    // Wait for fonts & images to finish loading
    await client.send('Runtime.evaluate', {
      expression: `(async () => {
        await document.fonts.ready;
        const imgs = Array.from(document.images);
        await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));
        return true;
      })()`,
      awaitPromise: true,
    });
    await sleep(300);

    if (mode === 'pdf') {
      // Measure overflow on every .page element
      const evalRes = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const pages = Array.from(document.querySelectorAll('.page'));
          return pages.map((el, idx) => {
            const rect = el.getBoundingClientRect();
            const vOverflow = Math.max(0, Math.ceil(el.scrollHeight - el.clientHeight));
            const hOverflow = Math.max(0, Math.ceil(el.scrollWidth - el.clientWidth));
            // Also check all descendants bounding box against page rect
            let maxBottomOut = 0;
            let maxRightOut = 0;
            for (const child of el.querySelectorAll('*')) {
              const r = child.getBoundingClientRect();
              if (r.width === 0 && r.height === 0) continue;
              const bo = Math.ceil(r.bottom - rect.bottom);
              const ro = Math.ceil(r.right - rect.right);
              if (bo > maxBottomOut) maxBottomOut = bo;
              if (ro > maxRightOut) maxRightOut = ro;
            }
            return {
              page: idx + 1,
              clientH: Math.round(el.clientHeight),
              scrollH: Math.round(el.scrollHeight),
              vOverflow,
              hOverflow,
              maxBottomOut: Math.max(0, maxBottomOut),
              maxRightOut: Math.max(0, maxRightOut)
            };
          });
        })()`,
        returnByValue: true,
      });

      const metrics = evalRes.result.value || [];
      let anyOverflow = false;
      for (const m of metrics) {
        const bad = m.vOverflow > 0 || m.hOverflow > 0 || m.maxBottomOut > 1 || m.maxRightOut > 1;
        if (bad) anyOverflow = true;
        console.log(
          `Page ${String(m.page).padStart(2, '0')}: clientH=${m.clientH} scrollH=${m.scrollH} vOver=${m.vOverflow}px hOver=${m.hOverflow}px childBottomOut=${m.maxBottomOut}px childRightOut=${m.maxRightOut}px ${bad ? 'OVERFLOW!' : 'OK'}`
        );
      }

      const pdfRes = await client.send('Page.printToPDF', {
        printBackground: true,
        preferCSSPageSize: true,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
        scale: 1,
      });
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, Buffer.from(pdfRes.data, 'base64'));
      console.log(`PDF written: ${outputPath} (${metrics.length} pages)`);
      if (anyOverflow) {
        console.error('ERROR: Overflow detected!');
        process.exitCode = 2;
      }
    } else if (mode === 'png') {
      const shot = await client.send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width, height, scale: 1 },
      });
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, Buffer.from(shot.data, 'base64'));
      console.log(`PNG written: ${outputPath} (${width}x${height})`);
    }
  } finally {
    if (client) client.close();
    chrome.kill();
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
