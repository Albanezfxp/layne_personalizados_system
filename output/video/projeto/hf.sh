#!/usr/bin/env bash
# Roda o CLI do HyperFrames com o ffmpeg/ffprobe locais (nada instalado no sistema) e sem telemetria.
AQUI="$(cd "$(dirname "$0")" && pwd)"
B="$(cygpath -w "$AQUI/captura/node_modules/.video-bin" 2>/dev/null || echo "$AQUI/captura/node_modules/.video-bin")"
export HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_SKIP_SKILLS=1
export HYPERFRAMES_FFMPEG_PATH="$B\ffmpeg.exe" HYPERFRAMES_FFPROBE_PATH="$B\ffprobe.exe"
cd "$AQUI" && exec npx --yes hyperframes@0.9.79 "$@"
