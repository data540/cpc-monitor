// Graba los vídeos de la guía sobre la app local con datos ficticios («Viajes Aurora») y voz de Fish Audio.
//
//   npm run guia -- 01-overview 04-cpa-analysis
//   npm run guia -- --all
//   npm run guia -- --ensayo 01-overview   (escenas sin voz ni vídeo: una captura por escena en scripts/guia/.tmp/<id>/)
//
// Necesita la app arrancada (npm run dev → http://localhost:3005), Chrome y ffmpeg/ffprobe en el PATH.
// No usa Google Ads, la IA ni la base de datos: el navegador recibe una sesión de prueba firmada con
// NEXTAUTH_SECRET (su correo, paid@viajesaurora.test, debe estar en ALLOWED_EMAILS de .env.local) y las llamadas a /api/* (salvo /api/auth) se responden con scripts/guia/demo/api.ts.
//
// Narración: cada línea `**Voz:** «…»` del markdown de la guía (docs/guia), en orden.
// Acciones: scripts/guia/scenes/<id>.mjs, una función por línea Voz.
// Salida: public/guia/<id>.mp4 (lo sirve la app) + póster JPG.

import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import { createDemoApi } from './demo/api.ts';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fishKey, fishSpeak } from './fishVoice.mjs';
import { loadPronunciation } from './pronunciation.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DOCS = path.join(ROOT, 'docs/guia');
const OUT = path.join(ROOT, 'public/guia');
const TMP = path.join(HERE, '.tmp');
const DEMO = process.env.GUIA_APP_URL || 'http://localhost:3005';
const SIZE = { width: 1920, height: 1080 };
const GAP_MS = 700; // silence after each scene
const TITLE_MS = 2500; // title card before the first scene

/** Video id → its guide file. */
export const VIDEOS = {
  '00-primeros-pasos': '00-inicio/primeros-pasos.md',
  '01-overview': '01-overview/overview.md',
  '03-desperdicio': '03-cpc-analysis/desperdicio.md',
  '04-cpa-analysis': '04-cpa-analysis/cpa-analysis.md',
  '05-roas-configurar': '05-roas-analysis/configurar-cliente.md',
  '05-roas-analisis': '05-roas-analysis/leer-el-analisis.md',
  '09-audit': '09-audit/audit.md',
};

/** Variable de .env.local (o del entorno) sin mostrarla. */
const envVar = (name) => {
  if (process.env[name]) return process.env[name];
  try {
    const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
    return (env.match(new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\r\\n]+)`, 'm')) || [])[1]?.trim();
  } catch { return undefined; }
};

/** Sesión de prueba (usuario ficticio, sin token de Google) e intercepción de /api/* con los datos de la demo. */
const prepareContext = async (context, demoOptions) => {
  const { encode } = createRequire(path.join(ROOT, 'package.json'))('next-auth/jwt');
  const secret = envVar('NEXTAUTH_SECRET');
  if (!secret) throw new Error('Falta NEXTAUTH_SECRET en .env.local');
  const token = await encode({ token: { name: 'Equipo Paid', email: 'paid@viajesaurora.test', id: 'guia-demo', sub: 'guia-demo' }, secret });
  await context.addCookies([{ name: 'next-auth.session-token', value: token, url: DEMO }]);
  const api = createDemoApi(demoOptions);
  await context.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname.startsWith('/api/auth')) return route.continue();
    const res = api(req.method(), url, req.postDataBuffer()?.toString('latin1') ?? null);
    if (res.delayMs) await sleep(res.delayMs);
    await route.fulfill({ status: res.status, contentType: 'application/json', body: JSON.stringify(res.json) });
  });
};

/** `### heading` + `**Voz:** «text»` pairs of a guide, in order. */
export const narrationOf = (markdown) => {
  const scenes = [];
  let heading = '';
  for (const line of markdown.split(/\r?\n/)) {
    const h = line.match(/^###\s+(.*)$/);
    if (h) heading = h[1].replace(/^Escena\s+\d+\s*[—-]\s*/i, '').replace(/^\d+\.\s*/, '').trim();
    const v = line.match(/^\*\*Voz:\*\*\s*«(.+)»\s*$/);
    if (v) scenes.push({ title: heading, text: v[1] });
  }
  return scenes;
};

const titleOf = (markdown) => (markdown.match(/^titulo:\s*"?(.+?)"?\s*$/m) || [])[1] || '';

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const durationOf = (file) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).trim());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Audio per scene: Fish Audio when FISH_AUDIO_API_KEY exists (GUIA_VOZ=windows forces the Windows voice). */
const synthesize = async (scenes, dir) => {
  const key = process.env.GUIA_VOZ === 'windows' ? undefined : fishKey(ROOT);
  if (key) {
    const say = loadPronunciation(path.join(HERE, 'pronunciacion.json'));
    const out = [];
    for (const [i, s] of scenes.entries()) {
      const file = path.join(dir, `voz-${String(i + 1).padStart(2, '0')}.mp3`);
      await fishSpeak({ key, text: say(s.text), file, cacheDir: path.join(HERE, '.cache/voz') });
      out.push({ file, seconds: durationOf(file) });
    }
    return out;
  }
  console.log('  (sin FISH_AUDIO_API_KEY: voz de Windows)');
  return synthesizeWindows(scenes, dir);
};

/** WAV per scene with the Windows Spanish voice. */
const synthesizeWindows = (scenes, dir) => {
  const jobs = scenes.map((s, i) => ({ file: path.join(dir, `voz-${String(i + 1).padStart(2, '0')}.wav`), text: s.text }));
  const jobsFile = path.join(dir, 'tts.json');
  fs.writeFileSync(jobsFile, JSON.stringify(jobs), 'utf8');
  run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, 'tts.ps1'), '-Jobs', jobsFile]);
  return jobs.map((j) => ({ file: j.file, seconds: durationOf(j.file) }));
};

// Cursor, caption bar, highlight box and title card drawn inside the page (the screencast has no cursor).
const OVERLAY = () => {
  const install = () => {
    if (document.getElementById('__guia-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      #__guia-cursor{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transition:transform .05s linear}
      #__guia-cursor.down{transform:scale(.85)}
      #__guia-caption{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483646;pointer-events:none;
        background:rgba(10,10,10,.88);border:1px solid rgba(0,212,255,.5);color:#f1f5f9;font:600 22px/1.3 Inter,system-ui,sans-serif;
        padding:12px 22px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.4);opacity:0;transition:opacity .3s}
      .__guia-box{position:fixed;z-index:2147483645;pointer-events:none;border:3px solid #00D4FF;border-radius:10px;
        box-shadow:0 0 0 9999px rgba(10,10,10,.35),0 0 18px rgba(0,212,255,.8);transition:all .25s}
      #__guia-title{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;
        background:radial-gradient(circle at 50% 40%,#003a47,#0a0a0a 70%);color:#f8fafc;font-family:Inter,system-ui,sans-serif;transition:opacity .5s}
      #__guia-title small{font-size:22px;letter-spacing:.3em;text-transform:uppercase;color:#00D4FF;margin-bottom:18px}
      #__guia-title b{font-size:54px;max-width:1400px;text-align:center}`;
    document.head.appendChild(style);
    const cursor = document.createElement('div');
    cursor.id = '__guia-cursor';
    cursor.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#fff" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cursor);
    const caption = document.createElement('div');
    caption.id = '__guia-caption';
    document.body.appendChild(caption);
    const pos = window.__guiaPos || { x: 960, y: 540 };
    cursor.style.left = pos.x + 'px';
    cursor.style.top = pos.y + 'px';
    document.addEventListener('mousemove', (e) => {
      window.__guiaPos = { x: e.clientX, y: e.clientY };
      cursor.style.left = e.clientX + 'px';
      cursor.style.top = e.clientY + 'px';
    }, true);
    document.addEventListener('mousedown', () => cursor.classList.add('down'), true);
    document.addEventListener('mouseup', () => cursor.classList.remove('down'), true);
  };
  if (document.body) install(); else document.addEventListener('DOMContentLoaded', install);
};

/** Helpers the scene files use. */
const helpers = (page) => {
  const center = async (locator) => {
    // Centre it in the window when it is not comfortably visible (sticky headers hide the top rows).
    let box = await locator.boundingBox();
    if (!box || box.y < 140 || box.y + Math.min(box.height, 600) > SIZE.height - 110) {
      await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' })).catch(() => {});
      await page.waitForTimeout(600);
      box = await locator.boundingBox();
    }
    if (!box) throw new Error(`Elemento no visible: ${locator}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
  };
  const h = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    async move(locator) {
      const { x, y } = await center(locator);
      await page.mouse.move(x, y, { steps: 28 });
      await page.waitForTimeout(150);
    },
    async click(locator) {
      await h.move(locator);
      await locator.click();
      await page.waitForTimeout(350);
    },
    /** Types like a person (short texts). */
    async type(locator, text, delay = 45) {
      await h.click(locator);
      await locator.pressSequentially(text, { delay });
    },
    /** Pastes (long texts). */
    async paste(locator, text) {
      await h.click(locator);
      await locator.fill(text);
      await page.waitForTimeout(300);
    },
    async select(locator, option) {
      await h.move(locator);
      await locator.selectOption(option);
      await page.waitForTimeout(400);
    },
    /** Green box around an element for `ms`. */
    async highlight(locator, ms = 1800, pad = 6) {
      const { box } = await center(locator);
      await page.evaluate(({ b, pad }) => {
        const el = document.createElement('div');
        el.className = '__guia-box';
        Object.assign(el.style, { left: `${b.x - pad}px`, top: `${b.y - pad}px`, width: `${b.width + pad * 2}px`, height: `${b.height + pad * 2}px` });
        document.body.appendChild(el);
      }, { b: box, pad });
      await page.waitForTimeout(ms);
      await page.evaluate(() => document.querySelectorAll('.__guia-box').forEach((e) => e.remove()));
    },
    async caption(text) {
      await page.evaluate((t) => {
        const c = document.getElementById('__guia-caption');
        if (!c) return;
        c.textContent = t;
        c.style.opacity = t ? '1' : '0';
      }, text);
    },
  };
  return h;
};

/** Frames from Chrome's screencast with their wall-clock time (seconds). */
const startScreencast = async (page, dir) => {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(dir, `f${String(frames.length).padStart(6, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: SIZE.width, maxHeight: SIZE.height, everyNthFrame: 1 });
  return {
    frames,
    stop: async () => { await cdp.send('Page.stopScreencast').catch(() => {}); },
  };
};

const buildVideo = ({ frames, audio, offsets, endT, dir, out }) => {
  const t0 = frames[0].t;
  // Variable frame rate: each frame lasts until the next one.
  const lines = [];
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : endT;
    lines.push(`file '${f.file.replace(/\\/g, '/')}'`, `duration ${Math.max(0.001, next - f.t).toFixed(3)}`);
  });
  lines.push(`file '${frames[frames.length - 1].file.replace(/\\/g, '/')}'`);
  const list = path.join(dir, 'frames.txt');
  fs.writeFileSync(list, lines.join('\n'));

  const args = ['-y', '-f', 'concat', '-safe', '0', '-i', list];
  audio.forEach((a) => args.push('-i', a.file));
  const graph = [`[0:v]fps=30,scale=${SIZE.width}:${SIZE.height}:flags=lanczos,format=yuv420p[vout]`];
  audio.forEach((_, i) => {
    const ms = Math.max(0, Math.round((offsets[i] - t0) * 1000));
    graph.push(`[${i + 1}:a]adelay=${ms}|${ms},apad[a${i}]`);
  });
  graph.push(`${audio.map((_, i) => `[a${i}]`).join('')}amix=inputs=${audio.length}:normalize=0[aout]`);
  args.push(
    '-filter_complex', graph.join(';'),
    '-map', '[vout]', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-tune', 'stillimage',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100',
    '-movflags', '+faststart', '-shortest', out,
  );
  run('ffmpeg', args);
};

const record = async (browser, id, rehearsal = false) => {
  const guide = VIDEOS[id];
  if (!guide) throw new Error(`Vídeo desconocido: ${id}. Opciones: ${Object.keys(VIDEOS).join(', ')}`);
  const markdown = fs.readFileSync(path.join(DOCS, guide), 'utf8');
  const scenes = narrationOf(markdown);
  const { default: sceneDef } = await import(`./scenes/${id}.mjs`);
  if (sceneDef.scenes.length !== scenes.length) {
    throw new Error(`${id}: el guion tiene ${scenes.length} frases de Voz y scenes/${id}.mjs ${sceneDef.scenes.length} escenas.`);
  }
  const dir = path.join(TMP, id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });

  console.log(`▶ ${id}: ${scenes.length} escenas · ${rehearsal ? 'ensayo (sin voz ni vídeo)' : 'generando voz…'}`);
  const audio = rehearsal ? scenes.map(() => ({ seconds: 0 })) : await synthesize(scenes, dir);

  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, locale: 'es-ES' });
  await prepareContext(context, sceneDef.demo);
  if (sceneDef.storage) await context.addInitScript((kv) => { for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); }, sceneDef.storage);
  await context.addInitScript(OVERLAY);
  const page = await context.newPage();
  const h = helpers(page);
  // Preparation before recording (login, choose advertiser…): not part of the video.
  if (sceneDef.setup) await sceneDef.setup(h, DEMO);
  else await page.goto(DEMO, { waitUntil: 'networkidle' });

  if (rehearsal) {
    for (let i = 0; i < scenes.length; i++) {
      await h.caption(scenes[i].title);
      console.log(`  ${i + 1}/${scenes.length} ${scenes[i].title}`);
      try {
        await sceneDef.scenes[i](h);
      } catch (e) {
        await page.screenshot({ path: path.join(dir, 'fallo.png') }).catch(() => {});
        const detail = e.message.split('\n').filter((l, n) => n === 0 || /waiting for|intercepts/.test(l)).slice(0, 3).join(' · ');
        throw new Error(`escena ${i + 1}: ${detail} (captura: ${path.relative(ROOT, path.join(dir, 'fallo.png'))})`);
      }
      await page.screenshot({ path: path.join(dir, `ensayo-${String(i + 1).padStart(2, '0')}.png`) });
    }
    await context.close();
    console.log(`✔ ensayo OK · capturas en ${path.relative(ROOT, dir)}`);
    return;
  }

  const cast = await startScreencast(page, path.join(dir, 'frames'));
  // Title card.
  await page.evaluate((title) => {
    const card = document.createElement('div');
    card.id = '__guia-title';
    card.innerHTML = `<small>CPC Monitor · Guía</small><b></b>`;
    card.querySelector('b').textContent = title;
    document.body.appendChild(card);
  }, titleOf(markdown));
  await sleep(TITLE_MS);
  await page.evaluate(() => { const c = document.getElementById('__guia-title'); c.style.opacity = '0'; setTimeout(() => c.remove(), 600); });
  await sleep(600);

  const offsets = [];
  for (let i = 0; i < scenes.length; i++) {
    const startedAt = Date.now() / 1000;
    offsets.push(startedAt);
    await h.caption(scenes[i].title);
    console.log(`  ${i + 1}/${scenes.length} ${scenes[i].title} (${audio[i].seconds.toFixed(1)} s de voz)`);
    await sceneDef.scenes[i](h);
    const left = audio[i].seconds * 1000 - (Date.now() / 1000 - startedAt) * 1000;
    if (left > 0) await sleep(left);
    await sleep(GAP_MS);
  }
  await h.caption('');
  await sleep(800);
  const endT = Date.now() / 1000;
  await cast.stop();
  if (cast.frames.length === 0) throw new Error('El screencast no ha capturado ningún fotograma.');
  await page.screenshot({ path: path.join(OUT, `${id}.jpg`), type: 'jpeg', quality: 85 });
  await context.close();

  const out = path.join(OUT, `${id}.mp4`);
  console.log(`  montando ${cast.frames.length} fotogramas + voz…`);
  buildVideo({ frames: cast.frames, audio, offsets, endT, dir, out });
  console.log(`✔ ${path.relative(ROOT, out)} (${durationOf(out).toFixed(0)} s)`);
};

const main = async () => {
  const args = process.argv.slice(2);
  const rehearsal = args.includes('--ensayo');
  const ids = args.includes('--all') ? Object.keys(VIDEOS) : args.filter((a) => !a.startsWith('--'));
  if (!ids.length) {
    console.log(`Uso: node scripts/guia/record.mjs [--ensayo] <id…> | --all\nVídeos: ${Object.keys(VIDEOS).join(', ')}`);
    process.exit(1);
  }
  const res = await fetch(DEMO).catch(() => null);
  if (!res?.ok) throw new Error(`La app no responde en ${DEMO}. Arráncala con npm run dev`);
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const id of ids) await record(browser, id, rehearsal);
  } finally {
    await browser.close();
  }
};

main().catch((e) => { console.error(`✖ ${e.message}`); process.exit(1); });
