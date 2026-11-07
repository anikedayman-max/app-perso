#!/usr/bin/env bash
# Régénère la voix du coach (outil de dev, pas une dépendance de l'app).
#   pip install piper-tts        # + ffmpeg
#   scripts/coach-voice/generate.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
MODEL_DIR="${HOME}/.cache/piper"; mkdir -p "$MODEL_DIR"
BASE=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/upmc/medium
for f in fr_FR-upmc-medium.onnx fr_FR-upmc-medium.onnx.json; do
  [ -f "$MODEL_DIR/$f" ] || curl -sSL -o "$MODEL_DIR/$f" "$BASE/$f"
done
ESBUILD=$(find node_modules/.pnpm -path '*esbuild/bin/esbuild' -type f | head -1)
TMP=$(mktemp -d)
"$ESBUILD" scripts/coach-voice/export-lines.ts --bundle --platform=node --log-level=warning --outfile="$TMP/lines.cjs"
node "$TMP/lines.cjs" > "$TMP/lines.json"
python3 scripts/coach-voice/generate.py "$TMP/lines.json" "$MODEL_DIR/fr_FR-upmc-medium.onnx"
