// scripts/toon-env.mjs — deteksi toolchain portabel (Windows/macOS/Linux).
// Semua path bisa dioverride lewat env: FFMPEG_PATH, FFPROBE_PATH, CHROME_PATH, TOON_PLAYWRIGHT, TOON_TMP.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FPS = 30, W = 1080, H = 1920;

function works(cmd, args = ['-version']) {
  try {
    const r = spawnSync(cmd, args, { stdio: 'ignore', timeout: 8000 });
    return !r.error && r.status === 0;
  } catch { return false; }
}
function pick(envName, cands, probeArgs = ['-version']) {
  if (process.env[envName] && fs.existsSync(process.env[envName])) return process.env[envName];
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  const base = envName === 'FFMPEG_PATH' ? 'ffmpeg' : envName === 'FFPROBE_PATH' ? 'ffprobe' : null;
  if (base && works(base, probeArgs)) return base;
  return cands[0] || base || '';
}

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';

export const FFMPEG = pick('FFMPEG_PATH', [
  'D:/Kumpulan Video Animasi/node_modules/ffmpeg-static/ffmpeg.exe',
  'C:/ffmpeg/bin/ffmpeg.exe', '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg',
]);
export const FFPROBE = pick('FFPROBE_PATH', [
  'D:/Kumpulan Video Animasi/node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe',
  'C:/ffmpeg/bin/ffprobe.exe', '/usr/bin/ffprobe', '/usr/local/bin/ffprobe', '/opt/homebrew/bin/ffprobe',
]);
export const CHROME = pick('CHROME_PATH', isWin ? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
] : isMac ? [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
] : [
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
], ['--version']);

export function loadChromium() {
  const bases = [
    process.env.TOON_PLAYWRIGHT_PKG,
    path.join(ROOT, 'package.json'),
    'D:/Kumpulan Video Animasi/package.json',
    path.join(process.cwd(), 'package.json'),
  ].filter(Boolean);
  let lastErr;
  for (const b of bases) {
    for (const pkg of ['playwright-core', 'playwright']) {
      try { const m = createRequire(b)(pkg); if (m.chromium) return m.chromium; } catch (e) { lastErr = e; }
    }
  }
  throw new Error('Playwright tidak ditemukan. Jalankan "npm i playwright-core" di folder proyek atau set TOON_PLAYWRIGHT_PKG. ' + (lastErr?.message || ''));
}

// Temp: utamakan D:\Temp\opencode bila ada (kebijakan mesin ini), selain itu os.tmpdir().
export const TMPD = process.env.TOON_TMP || (fs.existsSync('D:/Temp/opencode') ? 'D:/Temp/opencode/toon-tmp' : path.join(os.tmpdir(), 'toon-tmp'));
fs.mkdirSync(TMPD, { recursive: true });

export const okMark = b => b ? 'OK' : 'TIDAK DITEMUKAN';
export function toolchainReport() {
  return [
    `Node      : ${process.version}`,
    `ffmpeg    : ${FFMPEG} [${okMark(fs.existsSync(FFMPEG) || works(FFMPEG))}]`,
    `ffprobe   : ${FFPROBE} [${okMark(fs.existsSync(FFPROBE) || works(FFPROBE))}]`,
    `Chrome    : ${CHROME} [${okMark(!!CHROME && fs.existsSync(CHROME))}]`,
    `Temp      : ${TMPD}`,
  ].join('\n');
}
