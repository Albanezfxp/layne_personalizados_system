#!/usr/bin/env bash
# Pós-render: áudio a -14 LUFS / -1.5 dBTP (vídeo copiado), versão WhatsApp (≤16 MB) e pôster.
# Uso: ./entregar.sh [render-bruto.mp4]   (padrão: ../render-bruto.mp4)
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
BIN="$AQUI/captura/node_modules/.video-bin"
FF="$BIN/ffmpeg.exe"
SAIDA="$AQUI/.."
BRUTO="${1:-$SAIDA/render-bruto.mp4}"
MASTER="$SAIDA/layne-previa-sistema.mp4"
ZAP="$SAIDA/layne-previa-sistema-whatsapp.mp4"
POSTER="$SAIDA/poster.png"
TMP="$(mktemp -d)"

echo "== medição (passo 1 do loudnorm)"
"$FF" -hide_banner -nostats -i "$BRUTO" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2> "$TMP/ln.txt" || true
python - "$TMP/ln.txt" > "$TMP/ln.args" <<'EOF'
import json, re, sys
txt = open(sys.argv[1], encoding='utf-8', errors='replace').read()
d = json.loads(re.findall(r'\{[^{}]*\}', txt)[-1])
print(f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={d['input_i']}:measured_TP={d['input_tp']}:measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}:linear=true:print_format=summary")
print(f"antes: I={d['input_i']} LUFS, TP={d['input_tp']} dBTP", file=sys.stderr)
EOF
FILTRO="$(cat "$TMP/ln.args")"

echo "== master (vídeo copiado, áudio normalizado)"
"$FF" -hide_banner -v error -y -i "$BRUTO" -c:v copy -af "$FILTRO,aresample=48000" -c:a aac -b:a 192k -movflags +faststart "$MASTER"

echo "== versão WhatsApp (2 passadas, ~1400 kb/s)"
( cd "$TMP" && "$FF" -hide_banner -v error -y -i "$MASTER" -c:v libx264 -preset slow -b:v 1400k -pass 1 -an -f mp4 NUL && \
  "$FF" -hide_banner -v error -y -i "$MASTER" -c:v libx264 -preset slow -b:v 1400k -maxrate 2200k -bufsize 4400k -pass 2 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$ZAP" )

echo "== pôster (37,3 s: a caneca azul e \"Do seu jeito.\")"
"$FF" -hide_banner -v error -y -ss 37.3 -i "$MASTER" -frames:v 1 "$POSTER"

echo "== conferência"
"$FF" -hide_banner -nostats -i "$MASTER" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I:|LRA:|Peak:)" | tail -3
for f in "$MASTER" "$ZAP" "$POSTER"; do ls -la "$f"; done
rm -rf "$TMP"
