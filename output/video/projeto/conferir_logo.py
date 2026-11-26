"""Extrai do master os quadros de conferência da logo (abertura e cartela final) em resolução cheia.

Salva em output/video/conferencia/: o quadro inteiro, o recorte 1:1 da logo e o mesmo recorte com
contraste ampliado (232–254 → ×10), que revela qualquer caixa, faixa ou fantasma de 1–2 níveis.
Também mede o fundo em volta da tinta (deve ser liso).

Uso: python conferir_logo.py [master.mp4]
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

AQUI = Path(__file__).resolve().parent
FF = AQUI / 'captura/node_modules/.video-bin/ffmpeg.exe'
MASTER = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI.parent / 'layne-previa-sistema.mp4'
SAIDA = AQUI.parent / 'conferencia'
SAIDA.mkdir(exist_ok=True)
RECORTE = (510, 330, 1410, 750)  # x0, y0, x1, y1: a área da logo (900x420)

for nome, t in [('abertura-logo', 9.9), ('cartela-final', 75.5)]:
    quadro = SAIDA / f'{nome}-{t}s.png'
    subprocess.run([str(FF), '-v', 'error', '-y', '-ss', str(t), '-i', str(MASTER), '-frames:v', '1', str(quadro)], check=True)
    im = np.asarray(Image.open(quadro).convert('RGB')).astype(int)
    x0, y0, x1, y1 = RECORTE
    crop = im[y0:y1, x0:x1]
    Image.fromarray(crop.astype(np.uint8)).save(SAIDA / f'{nome}-{t}s-recorte-1x.png')
    Image.fromarray(np.clip((crop - 232) * 10, 0, 255).astype(np.uint8)).save(SAIDA / f'{nome}-{t}s-recorte-ampliado.png')
    g = crop.min(axis=2)
    fundo = ~ndimage.binary_dilation(g < 235, iterations=4)
    v = g[fundo]
    print(f'{nome} @ {t}s: fundo em volta da tinta min {v.min()} max {v.max()} (pixels: {v.size})')
print('quadros em', SAIDA)
