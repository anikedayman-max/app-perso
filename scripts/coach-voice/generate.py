#!/usr/bin/env python3
"""Génère la voix du coach : un MP3 par réplique dans apps/hub/public/coach/.

Voix : Piper (TTS neuronal libre, local), modèle fr_FR-upmc-medium, locuteur
"pierre" (jeu de données UPMC, CC-BY-SA 4.0). Rien n'est appelé depuis le
navigateur : les fichiers sont servis par Pages et mis en cache par le SW.

Ne régénère que les répliques modifiées (empreinte texte+réglages dans
manifest.json) : relancer après avoir ajouté une phrase coûte quelques secondes.
"""
import hashlib, json, subprocess, sys, tempfile, wave
from pathlib import Path

from piper import PiperVoice
from piper.config import SynthesisConfig

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/hub/public/coach'
MODEL = Path(sys.argv[2]) if len(sys.argv) > 2 else Path.home() / '.cache/piper/fr_FR-upmc-medium.onnx'
SPEAKER = 1  # pierre
CFG = SynthesisConfig(speaker_id=SPEAKER, length_scale=0.95, noise_scale=0.6, noise_w_scale=0.8)
SIG = f'upmc-pierre|{CFG.length_scale}|{CFG.noise_scale}|{CFG.noise_w_scale}|mp3-40k'

lines = json.loads(Path(sys.argv[1]).read_text())
OUT.mkdir(parents=True, exist_ok=True)
manifest_path = OUT / 'manifest.json'
old = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
voice = PiperVoice.load(str(MODEL))

manifest, made = {}, 0
for lid, line in sorted(lines.items()):
    text = line.get('tts') or line['text']
    h = hashlib.sha1(f'{SIG}|{text}'.encode()).hexdigest()[:10]
    mp3 = OUT / f'{lid}.mp3'
    manifest[lid] = h
    if old.get(lid) == h and mp3.exists():
        continue
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        with wave.open(tmp.name, 'wb') as w:
            voice.synthesize_wav(text, w, syn_config=CFG)
        # Normalisation de niveau (la voix passe par-dessus la musique) puis MP3 mono 40 kb/s.
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', tmp.name,
                        '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7,apad=pad_dur=0.08',
                        '-ac', '1', '-ar', '22050', '-b:a', '40k', str(mp3)], check=True)
    made += 1

for f in OUT.glob('*.mp3'):
    if f.stem not in manifest:
        f.unlink()
manifest_path.write_text(json.dumps(manifest, indent=0, sort_keys=True))
print(f'{made} répliques générées, {len(manifest)} au total -> {OUT.relative_to(ROOT)}')
