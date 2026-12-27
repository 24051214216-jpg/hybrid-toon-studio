"""Gabung rekaman suara per kalimat menjadi satu WAV.
cues.json: [{"file":"suara/1.wav","t":0.5}, ...]  Pakai: python tools/mix_voice.py cues.json assets/audio/voice.wav
File masukan: WAV 16-bit dengan sample rate sama."""
import json, sys, wave
from pathlib import Path
import numpy as np

cues = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
parts, rate = [], None
for c in cues:
    with wave.open(c["file"]) as f:
        if f.getsampwidth() != 2 or (rate and f.getframerate() != rate):
            raise SystemExit(f"{c['file']}: harus WAV 16-bit dengan sample rate sama")
        rate = f.getframerate()
        a = np.frombuffer(f.readframes(f.getnframes()), np.int16).reshape(-1, f.getnchannels()).mean(1)
    parts.append((int(c["t"] * rate), a))
    print(f"{c['file']}: {c['t']:.2f}-{c['t'] + len(a)/rate:.2f} detik (waktu video)")
mix = np.zeros(max(s + len(a) for s, a in parts))
for s, a in parts:
    mix[s:s + len(a)] += a
mix *= min(1, 30000 / (np.abs(mix).max() or 1))
Path(sys.argv[2]).parent.mkdir(parents=True, exist_ok=True)
with wave.open(sys.argv[2], "w") as out:
    out.setparams((1, 2, rate, 0, "NONE", ""))
    out.writeframes(mix.astype(np.int16).tobytes())
