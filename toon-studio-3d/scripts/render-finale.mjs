// scripts/render-finale.mjs — pipeline render Toon Studio 3D (portal statis + Chrome headless GPU + ffmpeg).
// Nama file dipertahankan dari film "JAMU LEVEL 5"; bekerja untuk naskah apa pun (lihat src/finale/script.js / META).
// Contoh:
//   node scripts/render-finale.mjs stills --times 1.2,5.2,9.5 --out out/finale-stills
//   node scripts/render-finale.mjs probe --step 0.5
//   node scripts/render-finale.mjs debug --t 26.6 --out out/finale-debug
//   node scripts/render-finale.mjs proofsheet --t 26.6 --out out/bukti-11-fitur.jpg
//   node scripts/render-finale.mjs render --out out/jamu-level-5-9x16.mp4 [--audio out/audio-finale.wav] [--from 0] [--to 46.4] [--kf 18]
//   node scripts/render-finale.mjs sheet --dir out/sheet-jamu --cols 4 --rows 3 --out out/jamu-sheet.jpg
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT, FPS, W, H, FFMPEG, FFPROBE, CHROME, TMPD, loadChromium } from './toon-env.mjs';

const chromium = loadChromium();
process.env.TEMP = TMPD; process.env.TMP = TMPD; process.env.TMPDIR = TMPD;

const args = process.argv.slice(2);
const mode = args[0] || 'stills';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = k => args.includes('--' + k);

function ffprobe(file) {
  return new Promise(res => {
    const p = spawn(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,nb_frames,sample_rate,channels,bit_rate', '-of', 'json', file]);
    let s = ''; p.stdout.on('data', d => s += d); p.on('close', () => { try { res(JSON.parse(s)); } catch { res(s); } });
  });
}
const probeText = o => {
  const f = o.format || {}, st = o.streams || [];
  const v = st.find(s => s.codec_type === 'video') || {}, a = st.find(s => s.codec_type === 'audio');
  return `dur=${(+f.duration).toFixed(3)}s size=${(f.size / 1048576).toFixed(2)}MB v=${v.codec_name} ${v.width}x${v.height} ${v.avg_frame_rate} n=${v.nb_frames}${a ? ` a=${a.codec_name} ${a.sample_rate}Hz ch=${a.channels}` : ''}`;
};

if (mode === 'sheet') {
  const dir = path.resolve(ROOT, opt('dir', 'out/sheet-jamu'));
  const cols = +opt('cols', 4), rows = +opt('rows', 3);
  const out = path.resolve(ROOT, opt('out', 'out/jamu-sheet.jpg'));
  const files = fs.readdirSync(dir).filter(f => /^s\d+\.jpg$/.test(f)).sort();
  const cells = cols * rows;
  if (!files.length) { console.error('no sNN.jpg in', dir); process.exit(1); }
  const cw = Math.floor(1080 / cols / 2) * 2, chh = Math.floor(cw * 16 / 9 / 2) * 2;
  for (let s = 0; s * cells < files.length; s++) {
    const part = files.slice(s * cells, (s + 1) * cells);
    while (part.length < cells) part.push(part[part.length - 1]);
    const tmpDir = path.join(TMPD, 'sheet_tmp'); fs.rmSync(tmpDir, { recursive: true, force: true }); fs.mkdirSync(tmpDir, { recursive: true });
    part.forEach((f, i) => fs.copyFileSync(path.join(dir, f), path.join(tmpDir, `f${String(i).padStart(3, '0')}.jpg`)));
    const o = s === 0 ? out : out.replace(/\.jpg$/, `-${s + 1}.jpg`);
    await new Promise((res, rej) => {
      const ff = spawn(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', '1', '-i', path.join(tmpDir, 'f%03d.jpg'), '-vf', `scale=${cw}:${chh},tile=${cols}x${rows}`, '-frames:v', '1', '-q:v', '3', o], { stdio: 'inherit' });
      ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)));
    });
    console.log('sheet', path.relative(ROOT, o), part.length);
  }
  process.exit(0);
}

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  let p; try { p = path.resolve(ROOT, '.' + path.posix.normalize('/' + decodeURIComponent(req.url.split('?')[0]))); } catch { res.writeHead(400); res.end(); return; }
  if (p.includes('\0') || (p !== ROOT && !p.startsWith(ROOT + path.sep))) { res.writeHead(403); res.end(); return; }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d); });
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const port = server.address().port;

const browser = await chromium.launch({
  ...(CHROME && fs.existsSync(CHROME) ? { executablePath: CHROME } : {}), headless: true,
  env: { ...process.env, TEMP: TMPD, TMP: TMPD, TMPDIR: TMPD },
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-webgl', '--disable-gpu-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', `--disk-cache-dir=${path.join(TMPD, 'chrome-cache')}`, '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errs = [], warns = {};
page.on('pageerror', e => { console.log('[pageerror]', e.message); errs.push(e.message); });
page.on('console', m => {
  const s = m.text();
  if (m.type() === 'error') { if (/favicon|404/.test(s)) { warns[s.slice(0, 90)] = (warns[s.slice(0, 90)] || 0) + 1; } else { console.log('[console.error]', s); errs.push(s); } }
  else if (m.type() === 'warning') { warns[s.slice(0, 110)] = (warns[s.slice(0, 110)] || 0) + 1; }
});
await page.goto(`http://127.0.0.1:${port}/finale.html?render=1`);
await page.waitForFunction('window.READY === true', null, { timeout: 90000 });
const initErr = await page.evaluate(() => window.__initError || '');
if (initErr) { console.log('[initError]', initErr); await browser.close(); server.close(); process.exit(1); }
console.log('GPU:', await page.evaluate(() => window.GPUINFO));
console.log('SCENE:', JSON.stringify(await page.evaluate(() => window.sceneStats)));
console.log('SHOTS:', JSON.stringify(await page.evaluate(() => window.SHOTS.map(s => [s.id, +s.t0.toFixed(2), +s.t1.toFixed(2)]))));

const grab = async t => {
  const url = await page.evaluate(tt => window.captureFrame(tt), t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};

if (mode === 'stills') {
  const outDir = path.resolve(ROOT, opt('out', 'out/finale-stills'));
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
  const times = opt('times', '1.2,5.2,9.5').split(',').map(Number);
  let i = 0;
  for (const t of times) {
    const t0 = Date.now();
    const buf = await grab(t);
    fs.writeFileSync(path.join(outDir, `t_${t.toFixed(2)}.jpg`), buf);
    fs.writeFileSync(path.join(outDir, `s${String(i).padStart(2, '0')}.jpg`), buf);
    console.log('wrote', 't=' + t.toFixed(2), (buf.length / 1024).toFixed(0) + 'KB', (Date.now() - t0) + 'ms');
    i++;
  }
} else if (mode === 'probe') {
  const duration = await page.evaluate(() => window.DURATION);
  const step = +opt('step', 0.5);
  let n = 0;
  for (let t = 0; t < duration; t += step) {
    const u = await page.evaluate(async tt => {
      try {
        window.captureFrame(tt);
        const g = window.__world || null;
        return 'ok';
      } catch (e) { return 'ERR ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(0, 5).join(' | '); }
    }, t);
    if (u.startsWith('ERR')) console.log('t=' + t.toFixed(2), u); else n++;
  }
  console.log('probe done ok=' + n, 'page errors:', errs.length, errs.slice(0, 3));
} else if (mode === 'debug') {
  const t = +opt('t', 26.6);
  const outDir = path.resolve(ROOT, opt('out', 'out/finale-debug'));
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
  for (const m of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const t0 = Date.now();
    const url = await page.evaluate(([tt, mm]) => window.captureDebug(tt, mm), [t, m]);
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    fs.writeFileSync(path.join(outDir, `mode${String(m).padStart(2, '0')}.jpg`), buf);
    console.log('debug mode', m, (buf.length / 1024).toFixed(0) + 'KB', (Date.now() - t0) + 'ms');
  }
} else if (mode === 'proofsheet') {
  const meta = await page.evaluate(() => window.META || {});
  const dur = await page.evaluate(() => window.DURATION);
  const jamu = (meta.preset === 'jamu') || (!meta.preset && meta.judul === 'JAMU LEVEL 5');
  const t = +opt('t', jamu ? 26.6 : +(dur * 0.55).toFixed(2));
  const out = path.resolve(ROOT, opt('out', 'out/bukti-11-fitur.jpg'));
  const tAux = jamu ? 3.4 : t;
  const items = [
    { m: 0, n: '00', title: 'BEAUTY (tanpa UI)', desc: 'Semua fitur aktif — HDR → ACES → sRGB' },
    { m: 1, n: '01', title: 'NORMAL / BUMP', desc: 'Normal view-space + bump derivatif (batu, kayu, tanah)' },
    { m: 3, n: '02', title: 'ROUGHNESS MAP', desc: 'Kekasaran per-material (basah mengkilap vs kayu kasar)' },
    { m: 4, n: '03', t: tAux, title: 'SUBSURFACE SCATTERING', desc: jamu ? 'Mask SSS (kain tenda, daun, tiang) + wrap diffusi — kamera lebar, t=3,4 dtk' : `Mask SSS (kain/daun/tiang) + wrap diffusi — t=${t} dtk` },
    { m: 5, n: '04', title: 'DIRECTIONAL SHADOW', desc: 'Shadow map PCF 3×3 — arah bulan / matahari pedas' },
    { m: 2, n: '05', title: 'AMBIENT OCCLUSION (SSAO)', desc: '16 sampel hemisphere, setengah resolusi + blur' },
    { m: 6, n: '06', title: 'EMISSIVE BLOOM', desc: 'Ekstraksi ambang HDR → blur 1/4 & 1/8' },
    { m: 10, n: '07', t: tAux, title: 'PLANAR REFLECTION', desc: jamu ? 'Pass cermin kamera di y=0 — tekstur refleksi mentah (kamera lebar, t=3,4 dtk)' : `Pass cermin kamera di y=0 — tekstur refleksi mentah (t=${t} dtk)` },
    { m: 7, n: '08', title: 'DEPTH / DISTANCE FOG', desc: 'Kedalaman view-space; kabut eksponensial di komposit' },
    { m: 8, n: '09', title: 'ACES (HDR pra-bloom)', desc: 'Kurva filmik ACES pada scene HDR tanpa bloom/AO' },
    { m: 9, n: '10', title: 'REINHARD (tanpa ACES)', desc: 'Pembanding: highlight terpotong datar' },
    { m: 0, n: '11', title: 'FINAL + UI OVERLAY', desc: 'HUD prompt bar, caption karaoke, gauge, kaca jamu' },
  ];
  const urls = [];
  for (const it of items) {
    const url = await page.evaluate(([tt, mm, ui]) => ui ? window.captureFrame(tt) : window.captureDebug(tt, mm), [it.t ?? t, it.m, it.n === '11']);
    urls.push(url);
  }
  const sheet = await page.evaluate(async items => {
    const cols = 4, tw = 540, th = 960, rows = Math.ceil(items.length / cols);
    const cv = document.createElement('canvas'); cv.width = cols * tw; cv.height = rows * th;
    const c = cv.getContext('2d');
    c.fillStyle = '#05070d'; c.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < items.length; i++) {
      const it = items[i], x = (i % cols) * tw, y = Math.floor(i / cols) * th;
      const img = new Image(); img.src = it.url; await img.decode();
      c.drawImage(img, x, y, tw, th);
      const g = c.createLinearGradient(0, y + th - 190, 0, y + th);
      g.addColorStop(0, 'rgba(4,7,14,0)'); g.addColorStop(0.45, 'rgba(4,7,14,0.86)'); g.addColorStop(1, 'rgba(4,7,14,0.97)');
      c.fillStyle = g; c.fillRect(x, y + th - 190, tw, 190);
      c.fillStyle = '#ffb24a'; c.fillRect(x + 26, y + th - 148, 6, 92);
      c.textBaseline = 'top'; c.textAlign = 'left';
      c.font = '800 38px "Arial Black", Impact, sans-serif'; c.fillStyle = '#ffe9c8';
      c.fillText(it.n, x + 46, y + th - 150);
      const nw = c.measureText(it.n).width;
      c.font = '800 27px "Trebuchet MS", sans-serif'; c.fillStyle = '#fff4e2';
      c.fillText(it.title, x + 46 + nw + 16, y + th - 142);
      c.font = '600 20px "Trebuchet MS", sans-serif'; c.fillStyle = '#c7d3e6';
      wrap(c, it.desc, x + 46, y + th - 96, tw - 76, 26);
      c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, tw - 2, th - 2);
    }
    function wrap(ctx, text, x, y, maxW, lh) {
      const words = text.split(' '); let line = '', yy = y;
      for (const w of words) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; } else line = test; }
      if (line) ctx.fillText(line, x, yy);
    }
    return cv.toDataURL('image/jpeg', 0.9);
  }, items.map((it, i) => ({ ...it, url: urls[i] })));
  fs.writeFileSync(out, Buffer.from(sheet.slice(sheet.indexOf(',') + 1), 'base64'));
  console.log('proofsheet', out, (fs.statSync(out).size / 1024).toFixed(0) + 'KB');
} else if (mode === 'render') {
  const duration = await page.evaluate(() => window.DURATION);
  const from = +opt('from', 0), to = +opt('to', duration);
  const f0 = Math.round(from * FPS), f1 = Math.round(to * FPS);
  const out = path.resolve(ROOT, opt('out', 'out/jamu-level-5-9x16.mp4'));
  let audio = path.resolve(ROOT, opt('audio', 'out/audio-finale.wav'));
  const hasAudio = fs.existsSync(audio);
  if (!hasAudio) console.log('[warn] audio tidak ditemukan:', audio, '-> render tanpa audio');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const vArgs = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-'];
  const aArgs = hasAudio ? ['-ss', String(from), '-i', audio] : [];
  const outArgs = hasAudio
    ? ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(opt('kf', 18)), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.1', '-r', String(FPS), '-g', '60', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2', '-t', String(to - from), '-movflags', '+faststart', out]
    : ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(opt('kf', 18)), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.1', '-r', String(FPS), '-g', '60', '-t', String(to - from), '-movflags', '+faststart', out];
  const ff = spawn(FFMPEG, [...vArgs, ...aArgs, ...outArgs], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))); });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const buf = await grab(f / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 60 === 0) {
      const el = (Date.now() - t0) / 1000;
      console.log(`frame ${f}/${f1} (${((f - f0) / FPS).toFixed(1)}s) elapsed ${el.toFixed(0)}s eta ${(el / Math.max(1, f - f0) * (f1 - f)).toFixed(0)}s`);
    }
  }
  ff.stdin.end(); await done;
  console.log('RENDERED', out, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  console.log('PROBE', probeText(await ffprobe(out)));
} else {
  console.log('mode tidak dikenal:', mode);
}

console.log('warn/404 ringkas:', JSON.stringify(warns));
await browser.close();
server.close();
if (flag('clean')) { try { fs.rmSync(TMPD, { recursive: true, force: true }); } catch {} }
process.exit(errs.length ? 2 : 0);
