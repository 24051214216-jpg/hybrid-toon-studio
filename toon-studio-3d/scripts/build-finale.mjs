// scripts/build-finale.mjs — satu perintah untuk naskah apa pun:
//   naskah -> src/finale/script.js -> audio -> probe -> stills -> proofsheet + debug -> render -> contact sheet -> verifikasi
// Pakai:
//   node scripts/build-finale.mjs --naskah examples/naskah-contoh-singkat.md --out out/sate-level-5-9x16.mp4
//   node scripts/build-finale.mjs --out out/jamu-level-5-9x16.mp4 --audio out/audio-finale.wav \
//        --stills out/finale-stills --proofsheet out/bukti-11-fitur.jpg --debug out/finale-debug --sheet out/jamu-sheet.jpg
// Opsi: --kf 18  --generic-audio  --skip-audio --skip-probe --skip-stills --skip-proofsheet --skip-debug --skip-render --skip-sheet --skip-check
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ROOT, FPS, FFMPEG, TMPD } from './toon-env.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const has = k => argv.includes('--' + k);
const abs = p => path.resolve(ROOT, p);
const NODE = process.execPath;
const rel = p => path.relative(ROOT, p).replace(/\\/g, '/');
const run = (label, script, args, allowFail = false) => {
  console.log(`\n▶ ${label}: node ${rel(script)} ${args.join(' ')}`);
  const r = spawnSync(NODE, [script, ...args], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0 && !allowFail) { console.error(`\n✖ ${label} gagal (exit ${r.status})`); process.exit(r.status || 1); }
  return r.status || 0;
};

const outArg = opt('out', 'out/toon-studio-9x16.mp4');
const out = abs(outArg);
const base = path.basename(out, path.extname(out));
const derived = (suffix, ext) => path.join(path.dirname(out), base + suffix + ext);
const audio = opt('audio', '') ? abs(opt('audio')) : '';
const stills = abs(opt('stills', rel(derived('-stills', ''))));
const proofsheet = abs(opt('proofsheet', rel(derived('-proofsheet', '.jpg'))));
const debugDir = abs(opt('debug', rel(derived('-debug', ''))));
const sheetDir = abs(opt('sheet-dir', rel(derived('-sheet', ''))));
const sheetOut = abs(opt('sheet', rel(derived('-sheet', '.jpg'))));
const kf = opt('kf', '18');

// ---------- 0. Naskah -> timeline ----------
let meta, dur, shots;
const naskahPath = opt('naskah', '');
const scriptFile = path.join(ROOT, 'src', 'finale', 'script.js');
let audioPath = audio;
let backup = null;
if (naskahPath) {
  const conv = await import(pathToFileURL(path.join(ROOT, 'tools', 'naskah-ke-timeline.mjs')).href);
  const naskahAbs = path.isAbsolute(naskahPath) ? naskahPath : path.resolve(ROOT, naskahPath);
  const text = fs.readFileSync(fs.existsSync(naskahAbs) ? naskahAbs : path.resolve(process.cwd(), naskahPath), 'utf8');
  const model = conv.parseNaskah(text);
  conv.validateModel(model);
  backup = path.join(TMPD, `script-backup-${Date.now()}.js`);
  if (fs.existsSync(scriptFile)) fs.copyFileSync(scriptFile, backup);
  fs.writeFileSync(scriptFile, conv.emitScriptJs(model), 'utf8');
  meta = model.meta; dur = model.duration; shots = model.shots;
  console.log(`NASKAH OK: "${meta.judul}" — ${dur} dtk, ${shots.length} shot, ${model.prompts.length} prompt, ${model.dialogue.length} dialog, ${model.stamps.length} stempel`);
  console.log('script.js lama dibackup ke:', backup);
  if (model.warnings.length) for (const w of model.warnings) console.log('  PERINGATAN: ' + w);
} else {
  const m = await import(pathToFileURL(scriptFile).href + '?v=' + Date.now());
  meta = m.META || { judul: 'Tanpa Judul', fps: 30, resolusi: '1080x1920', durasi: m.DURATION };
  dur = m.DURATION; shots = m.SHOTS;
  console.log(`SCRIPT: "${meta.judul}" — ${dur} dtk, ${shots.length} shot`);
}
const isJamu = (meta.preset === 'jamu') || (!meta.preset && meta.judul === 'JAMU LEVEL 5' && dur === 46.4);
const fps = meta.fps || FPS;
const totalFrames = Math.round(dur * fps);
const tProof = opt('t-proof', isJamu ? '26.6' : (dur * 0.55).toFixed(2));
if (!audioPath) audioPath = path.join(ROOT, 'out', isJamu ? 'audio-finale.wav' : 'audio-timeline.wav');

// ---------- 1. Audio ----------
if (!has('skip-audio')) {
  if (isJamu && !has('generic-audio')) {
    const jamuWav = path.join(ROOT, 'out', 'audio-finale.wav');
    run('audio (preset JAMU)', path.join(ROOT, 'tools', 'make-finale-audio.mjs'), [], false);
    fs.mkdirSync(path.dirname(audioPath), { recursive: true });
    if (path.resolve(jamuWav) !== path.resolve(audioPath)) fs.copyFileSync(jamuWav, audioPath);
  } else {
    run('audio (generik timeline)', path.join(ROOT, 'tools', 'make-timeline-audio.mjs'), ['--out', audioPath, '--script', scriptFile]);
  }
}

// ---------- 2. Probe ----------
if (!has('skip-probe')) {
  const st = run('probe halaman', path.join(ROOT, 'scripts', 'render-finale.mjs'), ['probe', '--step', '0.5'], true);
  if (st !== 0) { console.error('✖ probe gagal / ada page error'); process.exit(st || 1); }
}

// ---------- 3. Stills, proofsheet, debug ----------
const midTimes = shots.map(s => +(((s.t0 + s.t1) / 2)).toFixed(2));
let stillTimes = midTimes;
if (stillTimes.length > 12) stillTimes = Array.from({ length: 12 }, (_, i) => stillTimes[Math.round(i * (stillTimes.length - 1) / 11)]);
if (opt('stills-times', '')) stillTimes = opt('stills-times').split(',').map(Number);
if (!has('skip-stills')) {
  run('stills', path.join(ROOT, 'scripts', 'render-finale.mjs'), ['stills', '--times', stillTimes.join(','), '--out', stills]);
}
if (!has('skip-proofsheet')) {
  run('proofsheet 11 fitur', path.join(ROOT, 'scripts', 'render-finale.mjs'), ['proofsheet', '--t', String(tProof), '--out', proofsheet]);
}
if (!has('skip-debug')) {
  run('debug mode 00–10', path.join(ROOT, 'scripts', 'render-finale.mjs'), ['debug', '--t', String(tProof), '--out', debugDir]);
}

// ---------- 4. Render penuh ----------
if (!has('skip-render')) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  console.log(`\n▶ render ${totalFrames} frame @ ${fps} fps (${dur} dtk) → ${rel(out)}  [ETA ±${(totalFrames * 0.52 / 60).toFixed(1)} menit]`);
  const args = ['render', '--out', out, '--kf', kf, '--from', '0', '--to', String(dur)];
  if (fs.existsSync(audioPath)) args.push('--audio', audioPath);
  run('render', path.join(ROOT, 'scripts', 'render-finale.mjs'), args);
}

// ---------- 5. Contact sheet dari MP4 ----------
if (!has('skip-sheet') && !has('skip-render') && fs.existsSync(out)) {
  fs.rmSync(sheetDir, { recursive: true, force: true }); fs.mkdirSync(sheetDir, { recursive: true });
  let picks = midTimes;
  if (picks.length > 12) picks = Array.from({ length: 12 }, (_, i) => picks[Math.round(i * (picks.length - 1) / 11)]);
  let ok = 0;
  picks.forEach((t, i) => {
    const f = path.join(sheetDir, `s${String(i + 1).padStart(2, '0')}.jpg`);
    const r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(t), '-i', out, '-frames:v', '1', '-q:v', '2', f], { cwd: ROOT, stdio: 'inherit' });
    if (r.status === 0 && fs.existsSync(f)) ok++;
  });
  const n = picks.length, cols = Math.min(4, n), rows = Math.ceil(n / cols);
  run('contact sheet', path.join(ROOT, 'scripts', 'render-finale.mjs'), ['sheet', '--dir', sheetDir, '--cols', String(cols), '--rows', String(rows), '--out', sheetOut]);
  console.log(`frame contact sheet: ${ok}/${picks.length} dari MP4`);
}

// ---------- 6. Verifikasi ----------
if (!has('skip-check') && !has('skip-render') && fs.existsSync(out)) {
  const args = ['--video', out, '--dur', String(dur), '--frames', String(totalFrames)];
  if (fs.existsSync(audioPath)) args.push('--audio', audioPath);
  if (!has('skip-stills')) args.push('--stills', stills);
  if (!has('skip-proofsheet')) args.push('--proofsheet', proofsheet);
  if (!has('skip-debug')) args.push('--debug', debugDir);
  if (!has('skip-sheet')) args.push('--sheet', sheetOut);
  run('verifikasi deliverable', path.join(ROOT, 'scripts', 'check-finale.mjs'), args);
}

// ---------- Pulihkan script.js lama bila diminta ----------
if (backup && has('restore-script') && fs.existsSync(backup)) {
  fs.copyFileSync(backup, scriptFile);
  console.log('script.js dipulihkan dari backup:', backup);
}

// ---------- Ringkasan ----------
console.log('\n================ RINGKASAN BUILD ================');
console.log('judul    :', meta.judul);
console.log('durasi   :', dur, 'dtk ·', totalFrames, 'frame @', fps, 'fps · 1080×1920 · 9:16');
console.log('mode     :', isJamu ? 'preset JAMU (sutradara & audio khusus)' : 'generik (sutradara & audio mengikuti timeline)');
console.log('video    :', rel(out));
console.log('audio    :', rel(audioPath));
console.log('stills   :', rel(stills));
console.log('proofsheet:', rel(proofsheet));
console.log('debug    :', rel(debugDir));
console.log('sheet    :', rel(sheetOut));
console.log('=================================================');
