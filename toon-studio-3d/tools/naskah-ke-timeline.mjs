#!/usr/bin/env node
// tools/naskah-ke-timeline.mjs — "Naskah → timeline" untuk Toon Studio 3D (generik, tanpa dependensi).
// Mengubah naskah terstruktur (.md/.txt) menjadi modul timeline yang kompatibel dengan
// src/finale/script.js: DURATION, META, SHOTS, PROMPTS, SPEAKERS, DIALOGUE, STAMPS, FLASHES, activeShot().
//
// Pakai:
//   node tools/naskah-ke-timeline.mjs naskah.md --check
//   node tools/naskah-ke-timeline.mjs naskah.md -o src/finale/script.js
//   node tools/naskah-ke-timeline.mjs naskah.md --json naskah.json
//   node tools/naskah-ke-timeline.mjs --bantuan
//
// Format lengkap: references/format-naskah.md (di paket skill) atau templates/naskah-template.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROUND = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const PALETTE = [
  { col: '#5b6b8c', txt: '#e8eefc' }, { col: '#c98a0e', txt: '#fff3cc' },
  { col: '#1c8f83', txt: '#dcfff9' }, { col: '#a83457', txt: '#ffe3ee' },
  { col: '#b8452e', txt: '#ffe4da' }, { col: '#3d66b0', txt: '#e0ebff' },
  { col: '#b03078', txt: '#ffe0f2' }, { col: '#6b8f1c', txt: '#f2ffd9' },
  { col: '#7b4fb0', txt: '#efe4ff' }, { col: '#b06a1c', txt: '#ffeeda' },
];

const BANTUAN = `naskah-ke-timeline.mjs — ubah naskah terstruktur menjadi timeline film Toon Studio 3D

PEMAKAIAN
  node tools/naskah-ke-timeline.mjs <naskah.md> [opsi]

OPSI
  -o, --out <file.js>   Tulis modul timeline (default: cetak ke stdout)
  --check               Hanya validasi + ringkasan; tidak menulis file
  --json [file.json]    Tulis/cetak model JSON (taruh di akhir; bila tanpa nama file → stdout; tidak menulis JS)
  -h, --bantuan         Tampilkan bantuan ini

FORMAT SINGKAT (detail: references/format-naskah.md)
  # NASKAH: <judul>
  durasi: 46.4          (opsional; default = jumlah durasi shot)
  fps: 30
  resolusi: 1080x1920
  tagline: ...                 (opsional, kutipan di kartu akhir)
  subjudul: ...                (opsional, baris kecil di bawah judul)
  gauge: ENERGI                (opsional, label gauge kiri; default ENERGI)
  gaya: komedi                 (opsional: komedi|aksi|horor|misteri|drama|hangat; default komedi)
  preset: jamu                 (opsional, preset sutradara khusus; kosong = sutradara generik)

  ## S01 | 4.2 | <judul shot>
  - prompt  | tulis=0.55-1.95 | kirim=2.0 | hilang=2.9 | teks=warung.malam("Gang Kelinci") | hasil=Gang Kelinci · 21.47
  - pemain  | MBOK | MBOK SARI | #a83457 | #ffe3ee
  - dialog  | MBOK | 4.45-6.02 | Jamu Level Lima. Racikan malam ini.
  - dialog  | BIBO | ts=12.06,12.28 | end=12.55 | Satu teguk...
  - stempel | t=12.10 | teks=SRRRP! | pos=690,900 | rot=-0.14 | size=112 | warna=#fff6c8,#ffb020 | burst=#ffe08a | life=0.85
  - kilat   | t=12.10 | amp=0.34 | dur=0.32 | warna=1.0,0.84,0.58 | big=1 (khusus stempel)

MODE TANPA WAKTU (paling mudah — waktu dihitung otomatis, berurutan di dalam shot):
  ## S01 | 4 | Pasar malam
  - pemain  | BIBO | BIBO | #c98a0e | #fff3cc
  - prompt  | teks=pasar.buka("Gang Kelinci") | hasil=6 lapak
  - dialog  | NARATOR | Malam minggu, Gang Kelinci ramai pembeli.
  - dialog  | BIBO | Sate lima tusuk, Mbok!
  - stempel | teks=BARA! | big=1
  - kilat   | amp=0.55

OPSI SUTRADARA OTOMATIS (opsional, boleh ditulis di shot mana pun):
  - kamera  | dekat | lebar | sedang | rendah | tinggi | aksi | detail | penutup
  - suasana | tenang | hangat | tegang | heboh | sedih | lucu
Catatan: jangan mencampur mode tanpa waktu dengan field waktu (t=/tulis=/kirim=/ts=/end=) pada event yang sama.
`;

function fail(msg, line) { throw new Error((line ? `baris ${line}: ` : '') + msg); }

function parseNumber(s, what, line) {
  const v = Number(String(s).trim());
  if (!Number.isFinite(v)) fail(`${what} bukan angka: "${s}"`, line);
  return v;
}

function parseRange(s, line) {
  const raw = String(s).trim().replace(/[–—]/g, '-');
  const m = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/.exec(raw);
  if (!m) fail(`rentang waktu harus "awal-akhir" (mis. 0.55-1.95), dapat "${s}"`, line);
  const a = +m[1], b = +m[2];
  if (!(b > a)) fail(`rentang waktu terbalik/kosong: "${s}"`, line);
  return [a, b];
}

function parseList(s, n, what, line, coerce = Number) {
  const parts = String(s).split(',').map(x => x.trim()).filter(Boolean);
  if (n && parts.length !== n) fail(`${what} butuh ${n} nilai dipisah koma, dapat "${s}"`, line);
  return parts.map(x => { const v = coerce(x); if (typeof v === 'number' && !Number.isFinite(v)) fail(`${what} tidak valid: "${x}"`, line); return v; });
}

function parseFields(parts, line) {
  const out = {};
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim(); if (!p) continue;
    const eq = p.indexOf('=');
    if (eq < 0) fail(`opsi harus berformat kunci=nilai, dapat "${p}"`, line);
    out[p.slice(0, eq).trim().toLowerCase()] = p.slice(eq + 1).trim().replace(/^`([\s\S]*)`$/, '$1');
  }
  return out;
}

function unquote(s) {
  s = String(s).trim();
  if (s.length >= 2 && ((s[0] === '"' && s.at(-1) === '"') || (s[0] === "'" && s.at(-1) === "'"))) return s.slice(1, -1);
  return s;
}

function bool(v, def = false) {
  if (v === undefined) return def;
  return /^(1|true|ya|yes|on|big)$/i.test(String(v).trim());
}

function splitWords(text) { return text.trim().split(/\s+/).filter(Boolean); }

// Sebar waktu kata secara proporsional panjang kata di dalam [t0, t1].
function autoWordTimes(words, t0, t1) {
  const span = t1 - t0;
  if (!(span > 0)) fail('rentang dialog kosong');
  const weights = words.map(w => Math.max(1, w.replace(/[^\p{L}\p{N}]/gu, '').length) + 1.5);
  const total = weights.reduce((a, b) => a + b, 0);
  const usable = Math.max(0.05, span * 0.86);
  const ts = [];
  let acc = 0, prev = -Infinity;
  for (let i = 0; i < words.length; i++) {
    let t = t0 + usable * (acc / total);
    t = Math.max(t, prev + 0.04);
    t = Math.min(t, t1 - 0.05);
    t = ROUND(t, 2);
    if (t <= prev) t = ROUND(prev + 0.01, 2);
    ts.push(t); prev = t; acc += weights[i];
  }
  return ts;
}

// Hitung waktu otomatis untuk event yang ditulis tanpa waktu, berurutan di dalam shot.
function resolveAutoTiming(shots, DURATION, prompts, dialogue, stamps, flashes) {
  const endCard = Math.min(2.3, Math.max(1.5, DURATION * 0.12));
  for (let si = 0; si < shots.length; si++) {
    const sh = shots[si];
    if (!sh.autos || !sh.autos.length) continue;
    const isLast = si === shots.length - 1;
    const t0 = sh.t0, t1 = sh.t1, dur = t1 - t0;
    let hardEnd = isLast ? Math.min(t1 - 0.12, DURATION - endCard - 0.08) : t1 - 0.25;
    if (!(hardEnd > t0 + 0.15)) hardEnd = Math.max(t0 + 0.14, Math.min(t1 - 0.06, DURATION - 0.04));
    const lim = (v, a, b) => Math.min(b, Math.max(a, v));

    // 1) prompt otomatis
    let cursor = t0 + Math.min(0.4, Math.max(0.18, dur * 0.12));
    let lastAutoPromptSend = null;
    for (const a of sh.autos) {
      if (a.kind !== 'prompt') continue;
      const p = a.item;
      const wd = lim(0.5 + p.txt.length * 0.022, 0.55, 1.35);
      let s = Math.min(cursor, Math.max(t0 + 0.12, hardEnd - 0.35));
      let e = s + wd;
      const maxE = Math.max(s + 0.2, isLast ? Math.min(t1 - 0.25, DURATION - 0.15) : t1 - 0.12);
      if (e > maxE) e = maxE;
      if (e - s < 0.16) { s = Math.max(t0 + 0.05, maxE - 0.2); e = Math.min(maxE, s + 0.2); }
      p.t0 = ROUND(s); p.t1 = ROUND(e);
      p.send = ROUND(Math.min(DURATION - 0.05, e + 0.05));
      p.fade = ROUND(Math.min(DURATION - 0.02, Math.max(p.send + 0.35, p.send + 1.0)));
      lastAutoPromptSend = p.send;
      cursor = p.send + 0.16;
    }

    // 2) dialog otomatis (setelah prompt di shot ini)
    const dls = sh.autos.filter(a => a.kind === 'dialog');
    if (dls.length) {
      const shotPromptSends = prompts.filter(p => p.send >= t0 - 0.01 && p.send < t1 + 0.01).map(p => p.send);
      let start = Math.max(t0 + 0.32, lastAutoPromptSend !== null ? lastAutoPromptSend + 0.12 : 0, shotPromptSends.length ? Math.max(...shotPromptSends) + 0.12 : 0);
      if (start > hardEnd - 0.25) start = Math.max(t0 + 0.2, hardEnd - (dls.length * 0.5 + 0.15));
      const limitEnd = Math.min(t1 - 0.05, Math.max(hardEnd, start + dls.length * 0.52));
      if (start >= limitEnd - 0.1) start = Math.max(t0 + 0.08, limitEnd - dls.length * 0.42);
      const gap = 0.1;
      const nat = dls.map(a => Math.max(0.62, a.item.ws.length * 0.28 + 0.3));
      const totalNat = nat.reduce((x, y) => x + y, 0) + gap * (dls.length - 1);
      const avail = Math.max(0.3, limitEnd - start);
      const scale = totalNat > avail ? Math.max(0.35, avail / totalNat) : 1;
      let c = start;
      for (let i = 0; i < dls.length; i++) {
        const d = dls[i].item;
        let len = Math.max(0.3, nat[i] * scale);
        if (c + len > t1 - 0.03) len = Math.max(0.12, t1 - 0.03 - c);
        const s = ROUND(c), e = ROUND(Math.max(s + 0.1, c + len));
        d.ts = autoWordTimes(d.ws, s, e);
        d.end = ROUND(Math.min(DURATION - 0.01, e));
        c = d.end + gap;
      }
    }

    // 3) stempel otomatis
    const sts = sh.autos.filter(a => a.kind === 'stamp');
    if (sts.length) {
      let base = lastAutoPromptSend !== null ? lastAutoPromptSend + 0.22 : t0 + Math.min(1.05, Math.max(0.38, dur * 0.3));
      const span = Math.max(0.35, hardEnd - 0.12 - base);
      const step = Math.min(0.95, Math.max(0.32, span / sts.length));
      if (base + step * (sts.length - 1) > hardEnd - 0.1) base = Math.max(t0 + 0.22, hardEnd - 0.12 - step * (sts.length - 1));
      sts.forEach((a, i) => { a.item.t = ROUND(clamp(base + i * step, t0 + 0.12, Math.max(t0 + 0.2, t1 - 0.08))); });
    }

    // 4) kilat otomatis (sinkron ke stempel di shot yang sama bila ada)
    const fls = sh.autos.filter(a => a.kind === 'flash');
    if (fls.length) {
      const shotStamps = stamps.filter(s => s.t >= t0 - 0.01 && s.t < t1 + 0.01).map(s => s.t).sort((a, b) => a - b);
      let base = shotStamps.length ? shotStamps[0] : t0 + Math.min(1.05, Math.max(0.38, dur * 0.36));
      if (!shotStamps.length && lastAutoPromptSend !== null) base = Math.min(base, lastAutoPromptSend + 0.22);
      base = clamp(base, t0 + 0.12, Math.max(t0 + 0.2, t1 - 0.1));
      fls.forEach((a, i) => { a.item.t = ROUND(clamp(base + i * 0.18, t0 + 0.1, Math.max(t0 + 0.16, t1 - 0.06))); });
    }
  }
}

export function parseNaskah(text) {
  const warnings = [];
  const rawLines = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const meta = { judul: '', tagline: '', fps: 30, resolusi: '1080x1920', durasi: null, penulis: '', preset: '', subjudul: '', gauge: '', gaya: '' };
  const shots = [], prompts = [], speakers = [], dialogue = [], stamps = [], flashes = [];
  const speakerSeen = new Set();
  let cur = null, sawShot = false;

  const ensureSpeaker = (tag, def = null) => {
    tag = String(tag).trim();
    if (!/^[A-Za-z0-9_]+$/.test(tag)) fail(`tag pemain hanya boleh huruf/angka/underscore: "${tag}"`, cur?.line);
    if (!speakerSeen.has(tag)) {
      speakerSeen.add(tag);
      const d = def || {};
      const pal = PALETTE[speakers.length % PALETTE.length];
      speakers.push({
        tag,
        name: d.name || tag.replace(/_/g, ' '),
        col: d.col || pal.col,
        txt: d.txt || pal.txt,
      });
    } else if (def) {
      const sp = speakers.find(s => s.tag === tag);
      if (def.name) sp.name = def.name; if (def.col) sp.col = def.col; if (def.txt) sp.txt = def.txt;
    }
  };

  for (let li = 0; li < rawLines.length; li++) {
    const lineNo = li + 1;
    let line = rawLines[li].trim();
    if (!line) continue;
    if (/^\/\//.test(line)) continue;

    // Judul naskah: "# NASKAH: Judul" / "# Judul"
    if (/^#\s+/.test(line)) {
      const t = line.replace(/^#\s+/, '').replace(/^NASKAH\s*:\s*/i, '').trim();
      if (t && !meta.judul) meta.judul = t;
      continue;
    }

    // Shot: "## S01 | 4.2 | Judul shot"
    if (/^##\s+/.test(line)) {
      const body = line.replace(/^##\s+/, '');
      const parts = body.split('|').map(x => x.trim());
      if (parts.length < 2) fail('header shot harus "## S01 | <durasi> | <judul>"', lineNo);
      let id = parts.shift(), dur = null, titleParts = [];
      for (const p of parts) {
        if (dur === null && /^\d+(?:[.,]\d+)?$/.test(p)) dur = Number(p.replace(',', '.'));
        else titleParts.push(p);
      }
      if (!/^\S+$/.test(id)) fail('id shot tidak valid', lineNo);
      if (dur === null || !(dur > 0)) fail(`durasi shot "${id}" harus angka > 0`, lineNo);
      if (shots.some(s => s.id === id)) fail(`id shot ganda: ${id}`, lineNo);
      cur = { id, dur, title: titleParts.join(' | ') || id, line: lineNo, cam: '', mood: '', autos: [] };
      shots.push(cur); sawShot = true;
      continue;
    }

    // Meta global "kunci: nilai" sebelum shot pertama
    if (!sawShot && /^[A-Za-z_][\w-]*\s*:/.test(line)) {
      const k = line.slice(0, line.indexOf(':')).trim().toLowerCase(), v = line.slice(line.indexOf(':') + 1).trim();
      if (k === 'durasi') meta.durasi = parseNumber(v, 'durasi', lineNo);
      else if (k === 'fps') meta.fps = parseNumber(v, 'fps', lineNo);
      else if (k === 'resolusi') meta.resolusi = v.replace(/\s+/g, '');
      else if (k === 'judul') meta.judul = v;
      else if (k === 'tagline') meta.tagline = v;
      else if (k === 'penulis') meta.penulis = v;
      else if (k === 'preset') meta.preset = v.toLowerCase();
      else if (k === 'subjudul') meta.subjudul = v;
      else if (k === 'gauge') meta.gauge = v;
      else if (k === 'gaya' || k === 'genre') meta.gaya = v.toLowerCase();
      else warnings.push(`baris ${lineNo}: meta "${k}" diabaikan`);
      continue;
    }

    // Direktif shot: "- prompt | ...", "- dialog | ...", dll.
    if (/^-\s+/.test(line)) {
      if (!cur) fail('direktif harus berada di dalam shot (## ...)', lineNo);
      const m = /^-\s+([A-Za-z]+)\s*\|\s*(.*)$/.exec(line);
      if (!m) fail('direktif harus "kata | isi"', lineNo);
      const dir = m[1].toLowerCase(), rest = m[2];

      if (dir === 'kamera' || dir === 'cam' || dir === 'suasana' || dir === 'mood') {
        const hint = rest.split('|')[0].trim().toLowerCase();
        if (!hint) fail(`${dir} butuh nilai`, lineNo);
        if (dir === 'kamera' || dir === 'cam') cur.cam = hint; else cur.mood = hint;
        continue;
      }
      if (dir === 'prompt') {
        const f = parseFields(line.replace(/^-\s+\w+\s*\|/, '').split('|'), lineNo);
        const txt = f.teks ?? f.txt;
        if (!txt) fail('prompt butuh teks=...', lineNo);
        const out = f.hasil ?? f.out ?? '';
        if (f.kirim === undefined && f.send === undefined) {
          const pr = { t0: 0, t1: 0, send: 0, fade: 0, txt, out };
          prompts.push(pr); cur.autos.push({ kind: 'prompt', item: pr }); continue;
        }
        const send = parseNumber(f.kirim ?? f.send, 'kirim', lineNo);
        let t0, t1;
        if (f.tulis) [t0, t1] = parseRange(f.tulis, lineNo);
        else { t0 = Math.max(0, send - 0.7); t1 = Math.max(t0 + 0.05, send - 0.05); }
        const fade = f.hilang !== undefined ? parseNumber(f.hilang, 'hilang', lineNo) : send + 0.9;
        prompts.push({ t0: ROUND(t0), t1: ROUND(t1), send: ROUND(send), fade: ROUND(fade), txt, out });
        continue;
      }
      if (dir === 'pemain' || dir === 'speaker') {
        const p = rest.split('|').map(x => x.trim());
        if (p.length < 2) fail('pemain butuh: - pemain | TAG | NAMA | #warna | #teks', lineNo);
        const tag = p[0], name = p[1], col = p[2] || '', txt = p[3] || '';
        if (col && !/^#[0-9a-fA-F]{3,8}$/.test(col)) fail(`warna chip tidak valid: "${col}"`, lineNo);
        if (txt && !/^#[0-9a-fA-F]{3,8}$/.test(txt)) fail(`warna teks tidak valid: "${txt}"`, lineNo);
        ensureSpeaker(tag, { name, col: col || undefined, txt: txt || undefined });
        continue;
      }
      if (dir === 'dialog') {
        const dm = /^([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([\s\S]+)$/.exec(rest);
        const isTimed = dm && (/^(ts|end)\s*=/i.test(dm[2].trim()) || /^\d+(?:[.,]\d+)?\s*[–—\-]\s*\d+(?:[.,]\d+)?$/.test(dm[2].trim()));
        if (!isTimed) {
          // Mode tanpa waktu: - dialog | TAG | Teks dialog...
          const m2 = /^([^|]+?)\s*\|\s*([\s\S]+)$/.exec(rest);
          if (!m2) fail('dialog butuh: - dialog | TAG | <awal-akhir | ts=..> | teks', lineNo);
          const tag = m2[1].trim(), words = splitWords(m2[2]);
          if (!words.length) fail('dialog kosong', lineNo);
          ensureSpeaker(tag);
          const item = { tag, ws: words, ts: [], end: 0, _line: lineNo };
          dialogue.push(item); cur.autos.push({ kind: 'dialog', item }); continue;
        }
        const tag = dm[1].trim(), timing = dm[2].trim(), body = dm[3].trim();
        let words, ts, end;
        if (/^(ts|end)\s*=/i.test(timing)) {
          // Bentuk: - dialog | TAG | ts=.. | end=.. | teks
          const parts = body.split('|');
          const f = parseFields([timing, ...parts.slice(0, -1)], lineNo);
          words = splitWords(parts.at(-1) || '');
          if (!words.length) fail('dialog kosong', lineNo);
          if (!f.ts) fail('dialog ts= tanpa daftar waktu', lineNo);
          ts = parseList(f.ts, 0, 'ts', lineNo, Number);
          if (ts.length !== words.length) fail(`jumlah ts (${ts.length}) ≠ jumlah kata (${words.length})`, lineNo);
          end = f.end !== undefined ? parseNumber(f.end, 'end', lineNo) : ts.at(-1) + 0.35;
        } else {
          words = splitWords(body);
          if (!words.length) fail('dialog kosong', lineNo);
          const [a, b] = parseRange(timing, lineNo);
          ts = autoWordTimes(words, a, b); end = ROUND(b);
        }
        ensureSpeaker(tag);
        dialogue.push({ tag, ws: words, ts, end: ROUND(end), _line: lineNo });
        continue;
      }
      if (dir === 'stempel' || dir === 'stamp') {
        const f = parseFields(line.replace(/^-\s+\w+\s*\|/, '').split('|'), lineNo);
        const t = f.t !== undefined ? parseNumber(f.t, 't', lineNo) : null;
        const text = unquote(f.teks ?? f.text ?? '');
        if (!text) fail('stempel butuh teks=...', lineNo);
        let x = 540, y = 560;
        if (f.pos) { const p = parseList(f.pos, 2, 'pos', lineNo, Number); x = p[0]; y = p[1]; }
        else { if (f.x !== undefined) x = parseNumber(f.x, 'x', lineNo); if (f.y !== undefined) y = parseNumber(f.y, 'y', lineNo); }
        const cols = f.warna ? parseList(f.warna, 0, 'warna', lineNo, String) : ['#fff6c8', '#ffb020'];
        if (cols.length === 1) cols.push(cols[0]);
        if (cols.length !== 2) fail('warna stempel butuh 1–2 warna dipisah koma', lineNo);
        const st = {
          t: t === null ? 0 : ROUND(t), text, x: ROUND(x, 1), y: ROUND(y, 1),
          rot: ROUND(f.rot !== undefined ? parseNumber(f.rot, 'rot', lineNo) : 0, 3),
          size: ROUND(f.size !== undefined ? parseNumber(f.size, 'size', lineNo) : 140, 1),
          cols, burst: f.burst ?? cols[1],
          life: ROUND(f.life !== undefined ? parseNumber(f.life, 'life', lineNo) : 1.0, 3),
        };
        if (bool(f.big)) st.big = true;
        stamps.push(st);
        if (t === null) cur.autos.push({ kind: 'stamp', item: st });
        continue;
      }
      if (dir === 'kilat' || dir === 'flash') {
        const f = parseFields(line.replace(/^-\s+\w+\s*\|/, '').split('|'), lineNo);
        const t = f.t !== undefined ? parseNumber(f.t, 't', lineNo) : null;
        const col = f.warna ? parseList(f.warna, 3, 'warna', lineNo, Number) : [1.0, 0.88, 0.66];
        const fl = {
          t: t === null ? 0 : ROUND(t),
          amp: ROUND(f.amp !== undefined ? parseNumber(f.amp, 'amp', lineNo) : 0.3, 3),
          dur: ROUND(f.dur !== undefined ? parseNumber(f.dur, 'dur', lineNo) : 0.35, 3),
          col,
        };
        flashes.push(fl);
        if (t === null) cur.autos.push({ kind: 'flash', item: fl });
        continue;
      }
      fail(`direktif tidak dikenal: "${m[1]}" (pakai prompt/pemain/dialog/stempel/kilat/kamera/suasana)`, lineNo);
    }
    fail(`baris tidak dikenali: "${line.slice(0, 80)}"`, lineNo);
  }
  if (!shots.length) fail('naskah tidak memiliki shot (## S01 | durasi | judul)');

  // Hitung waktu kumulatif shot
  let acc = 0;
  for (const s of shots) { s.t0 = ROUND(acc); acc += s.dur; s.t1 = ROUND(acc); }
  const total = ROUND(acc);
  if (meta.fps !== 30) {
    warnings.push(`fps ${meta.fps} tidak didukung mesin (selalu 30 fps); diubah ke 30`);
    meta.fps = 30;
  }
  if (String(meta.resolusi).toLowerCase() !== '1080x1920') {
    warnings.push(`resolusi "${meta.resolusi}" tidak didukung mesin (selalu 1080x1920 9:16); diubah ke 1080x1920`);
    meta.resolusi = '1080x1920';
  }
  if (meta.durasi !== null && Math.abs(meta.durasi - total) > 0.021) {
    fail(`durasi meta (${meta.durasi}) ≠ jumlah durasi shot (${total}). Samakan atau hapus baris "durasi:".`);
  }
  const DURATION = meta.durasi !== null ? ROUND(meta.durasi) : total;

  // Selesaikan event "tanpa waktu" sesuai shot masing-masing
  resolveAutoTiming(shots, DURATION, prompts, dialogue, stamps, flashes);

  // Validasi & default lintas-entitas
  const inDur = (t, what, line) => { if (!(t >= 0 && t <= DURATION + 1e-6)) fail(`${what} (${t}) di luar durasi film (${DURATION})`, line); };
  for (const p of prompts) {
    inDur(p.t0, 'prompt t0'); inDur(p.send, 'prompt kirim'); inDur(p.fade, 'prompt hilang');
    if (!(p.t0 < p.t1)) fail(`prompt "${p.txt}": tulis harus t0 < t1`);
    if (!(p.t1 <= p.send + 1e-6)) fail(`prompt "${p.txt}": selesai menulis (${p.t1}) > kirim (${p.send})`);
    if (!(p.fade > p.send)) fail(`prompt "${p.txt}": hilang (${p.fade}) harus > kirim (${p.send})`);
    if (!(p.out || '').length) warnings.push(`prompt "${p.txt}" tanpa hasil= (baris hasil prompt kosong)`);
    const sh = shots.find(s => p.send >= s.t0 - 0.02 && p.send <= s.t1 + 0.02);
    if (!sh) warnings.push(`prompt "${p.txt}" (kirim ${p.send}) tidak berada dalam shot mana pun`);
  }
  for (const d of dialogue) {
    inDur(d.ts[0], 'dialog mulai', d._line); inDur(d.end, 'dialog end', d._line);
    if (!(d.end > d.ts.at(-1))) fail(`dialog "${d.ws.slice(0, 3).join(' ')}…": end harus > waktu kata terakhir`, d._line);
    for (let i = 1; i < d.ts.length; i++) if (!(d.ts[i] > d.ts[i - 1])) fail(`dialog "${d.ws.slice(0, 3).join(' ')}…": ts harus naik`, d._line);
    const sh = shots.find(s => d.ts[0] >= s.t0 - 0.02 && d.ts[0] < s.t1 + 0.02);
    if (!sh) warnings.push(`dialog "${d.ws.slice(0, 3).join(' ')}…" mulai ${d.ts[0]} di luar shot`);
    delete d._line;
  }
  for (const s of stamps) inDur(s.t, `stempel "${s.text}"`);
  for (const f of flashes) inDur(f.t, 'kilat');
  dialogue.sort((a, b) => a.ts[0] - b.ts[0]);
  stamps.sort((a, b) => a.t - b.t);
  flashes.sort((a, b) => a.t - b.t);
  prompts.sort((a, b) => a.send - b.send);

  const cleanShots = shots.map(s => ({
    id: s.id, t0: s.t0, t1: s.t1, title: s.title,
    ...(s.cam ? { cam: s.cam } : {}), ...(s.mood ? { mood: s.mood } : {}),
  }));
  return {
    meta: { judul: meta.judul || 'Tanpa Judul', tagline: meta.tagline, fps: meta.fps, resolusi: meta.resolusi, durasi: DURATION, penulis: meta.penulis, preset: meta.preset, subjudul: meta.subjudul, gauge: meta.gauge, gaya: meta.gaya },
    duration: DURATION, shots: cleanShots, prompts, speakers, dialogue, stamps, flashes, warnings,
  };
}

export function validateModel(m) {
  if (!(m.duration > 0)) throw new Error('durasi tidak valid');
  if (!m.shots.length) throw new Error('tidak ada shot');
  for (let i = 1; i < m.shots.length; i++) if (Math.abs(m.shots[i].t0 - m.shots[i - 1].t1) > 1e-6) throw new Error('shot tidak berurutan');
  if (!m.speakers.length) m.speakers.push({ tag: 'NARATOR', name: 'NARATOR', col: '#5b6b8c', txt: '#e8eefc' });
  return m;
}

// ------------------------------ EMITTER JS ------------------------------
const q = s => {
  s = String(s);
  if (s.includes("'") && !s.includes('"')) return '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
};
const num = n => (Object.is(n, -0) ? '0' : String(n));
function obj(o) {
  return '{ ' + Object.entries(o).map(([k, v]) => {
    const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : q(k);
    let val;
    if (Array.isArray(v)) val = '[' + v.map(x => typeof x === 'string' ? q(x) : num(x)).join(', ') + ']';
    else if (typeof v === 'string') val = q(v);
    else if (typeof v === 'number') val = num(v);
    else if (typeof v === 'boolean') val = v ? 'true' : 'false';
    else val = JSON.stringify(v);
    return `${key}: ${val}`;
  }).join(', ') + ' }';
}
const arr = (name, list) => `export const ${name} = [\n${list.map(x => '  ' + obj(x) + ',').join('\n')}\n];`;

export function emitScriptJs(m) {
  validateModel(m);
  const lines = [];
  lines.push(`// src/finale/script.js — dihasilkan oleh tools/naskah-ke-timeline.mjs dari naskah "${m.meta.judul}".`);
  lines.push(`// Jangan sunting manual angka waktu di sini tanpa memperbarui naskah sumber; semua waktu dalam detik.`);
  lines.push('');
  lines.push(`export const DURATION = ${num(m.duration)};`);
  lines.push('');
  lines.push(`export const META = ${obj({
    judul: m.meta.judul, fps: m.meta.fps, resolusi: m.meta.resolusi, durasi: m.duration,
    ...(m.meta.penulis ? { penulis: m.meta.penulis } : {}),
    ...(m.meta.tagline ? { tagline: m.meta.tagline } : {}),
    ...(m.meta.subjudul ? { subjudul: m.meta.subjudul } : {}),
    ...(m.meta.gauge ? { gauge: m.meta.gauge } : {}),
    ...(m.meta.gaya ? { gaya: m.meta.gaya } : {}),
    ...(m.meta.preset ? { preset: m.meta.preset } : {}),
  })};`);
  lines.push('');
  lines.push(arr('SHOTS', m.shots));
  lines.push('');
  lines.push(`// Prompt bar: t0 mulai mengetik, t1 selesai mengetik, send = Enter ditekan, fade = hilang`);
  lines.push(arr('PROMPTS', m.prompts));
  lines.push('');
  lines.push(`// Dialog karaoke per kata. tag dipakai untuk lip-sync & warna chip pembicara.`);
  lines.push('export const SPEAKERS = {');
  for (const s of m.speakers) lines.push(`  ${/^[A-Za-z_$][\w$]*$/.test(s.tag) ? s.tag : q(s.tag)}: ${obj({ name: s.name, col: s.col, txt: s.txt })},`);
  lines.push('};');
  lines.push('');
  lines.push(arr('DIALOGUE', m.dialogue));
  lines.push('');
  lines.push(`// Stempel komik (digambar di overlay 2D)`);
  lines.push(arr('STAMPS', m.stamps));
  lines.push('');
  lines.push(`// Kilatan layar penuh (UI) + guncangan kamera (film.js)`);
  lines.push(arr('FLASHES', m.flashes));
  lines.push('');
  lines.push(`export function activeShot(t) {`);
  lines.push(`  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s;`);
  lines.push(`  return SHOTS[SHOTS.length - 1];`);
  lines.push(`}`);
  lines.push('');
  return lines.join('\n');
}

function summary(m) {
  return [
    `judul      : ${m.meta.judul}`,
    `durasi     : ${m.duration} dtk (${Math.round(m.duration * (m.meta.fps || 30))} frame @ ${m.meta.fps || 30} fps, ${m.meta.resolusi})`,
    `shot       : ${m.shots.length} (${m.shots[0].id}–${m.shots.at(-1).id})`,
    `prompt     : ${m.prompts.length}`,
    `pemain     : ${m.speakers.length} (${m.speakers.map(s => s.tag).join(', ')})`,
    `dialog     : ${m.dialogue.length} baris`,
    `stempel    : ${m.stamps.length}`,
    `kilat      : ${m.flashes.length}`,
  ].join('\n');
}

function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('-h') || argv.includes('--bantuan') || argv.includes('--help')) { console.log(BANTUAN); process.exit(0); }
  const input = argv[0];
  const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const has = k => argv.includes(k);
  try {
    const text = fs.readFileSync(input, 'utf8');
    const m = parseNaskah(text);
    validateModel(m);
    if (has('--json')) {
      const target = opt('--json');
      const json = JSON.stringify(m, null, 2);
      if (target && !target.startsWith('-')) { fs.writeFileSync(target, json + '\n'); console.log('JSON  :', target); } else console.log(json);
    }
    console.log(summary(m));
    if (m.warnings.length) { console.log('PERINGATAN:'); for (const w of m.warnings) console.log('  - ' + w); }
    if (has('--check')) { console.log('NASKAH OK'); return; }
    if (has('--json')) return;
    const out = opt('-o') ?? opt('--out');
    const js = emitScriptJs(m);
    if (out) {
      fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
      fs.writeFileSync(out, js); console.log('TULIS :', out);
    } else console.log('\n' + js);
    console.log('NASKAH OK');
  } catch (e) {
    console.error('GAGAL  : ' + e.message);
    process.exit(1);
  }
}

const isMain = (() => { try { return process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } })();
if (isMain) main();
