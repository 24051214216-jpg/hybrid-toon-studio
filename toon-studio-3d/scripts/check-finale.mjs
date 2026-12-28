// scripts/check-finale.mjs — verifikasi otomatis deliverable Toon Studio 3D (generik untuk naskah apa pun).
// Pakai:
//   node scripts/check-finale.mjs --video out/jamu-level-5-9x16.mp4 --audio out/audio-finale.wav --dur 46.4
//   node scripts/check-finale.mjs --video out/x.mp4 --stills out/x-stills --proofsheet out/x-proofsheet.jpg --sheet out/x-sheet.jpg --debug out/x-debug
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, FFMPEG, FFPROBE } from './toon-env.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const has = k => argv.includes('--' + k);
const abs = p => path.resolve(ROOT, p);

const video = abs(opt('video', 'out/jamu-level-5-9x16.mp4'));
const audio = opt('audio', '') ? abs(opt('audio')) : '';
const expectDur = opt('dur', '') === '' ? null : +opt('dur');
const expectFrames = opt('frames', '') !== '' ? +opt('frames') : null;
const stills = opt('stills', '') ? abs(opt('stills')) : '';
const proofsheet = opt('proofsheet', '') ? abs(opt('proofsheet')) : '';
const sheet = opt('sheet', '') ? abs(opt('sheet')) : '';
const debugDir = opt('debug', '') ? abs(opt('debug')) : '';
const minStills = +opt('min-stills', stills ? 1 : 0);

const failures = [], notes = [];
const ok = (cond, msg) => { if (cond) console.log('  OK   ' + msg); else { console.log('  GAGAL ' + msg); failures.push(msg); } };
const fmt = (n, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : String(n));

function fprobe(file) {
  const r = spawnSync(FFPROBE, ['-v', 'error', '-show_entries',
    'format=duration,size,bit_rate:stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,nb_frames,sample_rate,channels,bit_rate,pix_fmt,profile',
    '-of', 'json', file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffprobe gagal: ${file}\n${r.stderr}`);
  return JSON.parse(r.stdout);
}
function volDetect(file) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const txt = (r.stderr || '') + (r.stdout || '');
  const mean = /mean_volume:\s*(-?[\d.]+)\s*dB/.exec(txt), max = /max_volume:\s*(-?[\d.]+)\s*dB/.exec(txt);
  return { mean: mean ? +mean[1] : NaN, max: max ? +max[1] : NaN };
}

console.log('== CHECK DELIVERABLE ==');
console.log('video :', video);
console.log('audio :', audio || '(tidak dicek terpisah)');
ok(fs.existsSync(video), 'file video ada');
if (!fs.existsSync(video)) { console.log('\nRINGKASAN: GAGAL'); process.exit(1); }

const vp = fprobe(video);
const streams = vp.streams || [], f = vp.format || {};
const v = streams.find(s => s.codec_type === 'video') || {};
const a = streams.find(s => s.codec_type === 'audio');
console.log(`video stream: ${v.codec_name} ${v.profile || ''} ${v.pix_fmt || ''} ${v.width}x${v.height} ${v.avg_frame_rate} fps frames=${v.nb_frames} dur=${fmt(+f.duration, 3)}s size=${fmt(f.size / 1048576)}MB bitrate=${fmt((+f.bit_rate || 0) / 1e6)}Mbps`);
ok(v.codec_name === 'h264', 'codec video h264');
ok(v.width === 1080 && v.height === 1920, 'resolusi 1080x1920 (9:16)');
ok(v.avg_frame_rate === '30/1', 'frame rate 30/1');
const dur = +f.duration;
if (expectDur !== null) ok(Math.abs(dur - expectDur) <= 0.05, `durasi ${fmt(dur, 3)} dtk ≈ ${expectDur} dtk`);
const frames = +(v.nb_frames || 0);
const wantFrames = expectFrames ?? (expectDur !== null ? Math.round(expectDur * 30) : null);
if (wantFrames !== null) ok(frames === wantFrames, `jumlah frame ${frames} = ${wantFrames}`);
ok(!!a, 'ada stream audio di dalam MP4');
if (a) {
  ok(a.codec_name === 'aac', `audio MP4 aac (${a.codec_name})`);
  ok(+a.sample_rate === 44100 && +a.channels === 2, `audio ${a.sample_rate} Hz ${a.channels} kanal`);
}

// uji dekode penuh
console.log('uji dekode penuh ...');
const dec = spawnSync(FFMPEG, ['-v', 'error', '-i', video, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const decErr = (dec.stderr || '').trim();
ok(dec.status === 0 && decErr === '', `dekode penuh error-free${decErr ? ' -> ' + decErr.slice(0, 160) : ''}`);

// loudness MP4
const lv = volDetect(video);
console.log(`loudness MP4: mean=${fmt(lv.mean, 1)} dB max=${fmt(lv.max, 1)} dB`);
ok(lv.max <= 0.05, 'peak audio tidak clipping (> 0 dB)');
ok(lv.mean >= -32 && lv.mean <= -8, 'mean audio wajar (−32…−8 dB)');
if (Math.abs(lv.max) > 0.6) notes.push(`max_volume ${fmt(lv.max, 1)} dB (jauh dari 0)`);

if (audio) {
  console.log('-- audio WAV --');
  ok(fs.existsSync(audio), 'file audio ada');
  if (fs.existsSync(audio)) {
    const wp = fprobe(audio), ws = (wp.streams || [])[0] || {}, wf = wp.format || {};
    const wd = +wf.duration;
    console.log(`wav: ${ws.codec_name} ${ws.sample_rate}Hz ch=${ws.channels} dur=${fmt(wd, 3)}s size=${fmt(wf.size / 1048576)}MB`);
    ok(+ws.sample_rate === 44100 && +ws.channels === 2, 'WAV 44.1 kHz stereo');
    ok(Math.abs(wd - dur) <= 0.08, `durasi WAV ${fmt(wd, 3)} dtk ≈ video ${fmt(dur, 3)} dtk`);
    const wl = volDetect(audio);
    console.log(`loudness WAV: mean=${fmt(wl.mean, 1)} dB max=${fmt(wl.max, 1)} dB`);
    ok(wl.max <= 0.05, 'peak WAV tidak clipping');
  }
}

if (stills) {
  const n = fs.existsSync(stills) ? fs.readdirSync(stills).filter(x => /^s\d+\.jpg$/i.test(x)).length : 0;
  ok(n >= Math.max(1, minStills), `stills ${n} berkas sNN.jpg di ${path.relative(ROOT, stills)}${minStills ? ` (min ${minStills})` : ''}`);
}
if (proofsheet) {
  ok(fs.existsSync(proofsheet) && fs.statSync(proofsheet).size > 20000, `proofsheet ada & > 20 KB (${fs.existsSync(proofsheet) ? fmt(fs.statSync(proofsheet).size / 1024, 0) + ' KB' : 'tidak ada'})`);
}
if (sheet) ok(fs.existsSync(sheet) && fs.statSync(sheet).size > 20000, `contact sheet ada & > 20 KB (${fs.existsSync(sheet) ? fmt(fs.statSync(sheet).size / 1024, 0) + ' KB' : 'tidak ada'})`);
if (debugDir) {
  const n = fs.existsSync(debugDir) ? fs.readdirSync(debugDir).filter(x => /^mode\d+\.jpg$/i.test(x)).length : 0;
  ok(n >= 11, `debug ${n} panel modeNN.jpg`);
}

console.log('\n== RINGKASAN ==');
if (notes.length) { console.log('catatan:'); for (const n of notes) console.log('  - ' + n); }
if (failures.length) { console.log(`GAGAL (${failures.length}): ` + failures.join(' | ')); process.exit(1); }
console.log('SEMUA CEK LULUS ✔');
