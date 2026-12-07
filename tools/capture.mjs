// Drives headless Chromium over the DevTools protocol to render the game's screenshot scenes and
// to play-test it with scripted key presses, printing every console error and uncaught exception.
//
//   node tools/capture.mjs shot <scene> <out.png> [port]
//   node tools/capture.mjs play <out.png> [port]      (title → launch → fly, scan, chart)
import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [mode, a, b, c] = process.argv.slice(2);
const root = join(homedir(), '.cache/ms-playwright/chromium-1254');
const chrome = join(root, readdirSync(root).find((d) => d.startsWith('chrome-linux')), 'chrome');
const debugPort = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1280,800', `--remote-debugging-port=${debugPort}`, '--user-data-dir=' + join(process.env.TMPDIR ?? '/tmp', `cap-${debugPort}`), 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let id = 0;
const waiting = new Map();
const problems = [];

async function connect() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((r) => ws.addEventListener('open', r));
      ws.addEventListener('message', (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && waiting.has(msg.id)) {
          waiting.get(msg.id)(msg.result ?? msg.error);
          waiting.delete(msg.id);
        } else if (msg.method === 'Runtime.exceptionThrown') problems.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
        else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) problems.push(msg.params.args.map((x) => x.value ?? x.description).join(' '));
        else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') problems.push(msg.params.entry.text + ' ' + (msg.params.entry.url ?? ''));
      });
      return;
    } catch {
      await sleep(200);
    }
  }
  throw new Error('chrome did not start');
}

function send(method, params = {}) {
  id += 1;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((r) => waiting.set(id, r));
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true });
  return res?.result?.value;
}

async function key(code, keyName, hold = 60) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyName.length === 1 ? keyName.toUpperCase().charCodeAt(0) : 13 });
  await sleep(hold);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName });
}

async function shoot(out) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Buffer.from(res.data, 'base64'));
}

async function main() {
  await connect();
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  const port = mode === 'shot' ? c ?? 8091 : b ?? 8091;
  if (mode === 'shot') {
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/${a.startsWith("zz") ? a : "?shot=" + a + "&seed=7"}` });
    for (let i = 0; i < 100 && (await evaluate('document.body?.dataset.ready')) !== 'yes'; i += 1) await sleep(200);
    await sleep(200);
    console.log('paint+stage ms', await evaluate('performance.now()|0'));
    await shoot(b);
  } else {
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
    for (let i = 0; i < 150 && (await evaluate('document.body?.dataset.ready')) !== 'yes'; i += 1) await sleep(200);
    await sleep(500);
    await shoot(a.replace('.png', '-title.png'));
    await key('Enter', 'Enter');
    await sleep(500);
    await key('KeyW', 'w', 1500);
    await key('KeyD', 'd', 300);
    await key('KeyW', 'w', 800);
    await key('Space', ' ', 1000);
    await shoot(a.replace('.png', '-fly.png'));
    await key('KeyM', 'm');
    await sleep(400);
    await shoot(a.replace('.png', '-chart.png'));
    await key('KeyM', 'm');
    await key('KeyE', 'e');
    await sleep(300);
    await shoot(a);
  }
  console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no console errors');
  proc.kill();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  proc.kill();
  process.exit(1);
});
