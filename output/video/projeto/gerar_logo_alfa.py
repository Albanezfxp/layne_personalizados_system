"""Gera a logo com transparência real para o filme (só em output/video/projeto/assets/img/).

O PNG do site (frontend/src/assets/images/logo-layne.png, 662x362) é RGBA com alpha 255 em tudo
e tem fundo não uniforme: ruído, blocos de compressão perto das letras e uma coluna cinza
(233,236,239) na borda direita. Aqui o fundo vira transparência de verdade:

- "color to alpha" contra o branco: núcleo de tinta (≥ 70 níveis abaixo do branco em algum canal)
  fica opaco com a cor ORIGINAL (rosa #F4274F, pingos CMYK, cinzas do texto, sem alteração);
- antialias: a cobertura é a projeção do pixel na reta branco → cor sólida do núcleo mais próximo,
  e a cor fica despremultiplicada (a própria cor sólida);
- só sobrevive um anel de até 2,5 px em volta do núcleo, e alpha < 0,12 vira 0. Isso zera a faixa
  cinza, os fantasmas acima de "Layne" e o ruído do fundo, mantendo a borda limpa.

O arquivo do frontend NÃO é alterado.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

AQUI = Path(__file__).resolve().parent
ORIGEM = AQUI / 'assets/img/logo-layne.png'           # cópia do PNG do site
DESTINOS = [AQUI / 'assets/img/logo-layne-alfa.png', AQUI / 'assets/img/logo-layne-marca-alfa.png']

C = np.asarray(Image.open(ORIGEM).convert('RGB')).astype(np.float64)
dist = 255.0 - C
dmax = dist.max(axis=2)

nucleo = dmax >= 70
# descarta só pixels de tinta soltos (1 px); os pingos dos "i" têm poucos pixels e ficam
rot, n = ndimage.label(nucleo)
tam = ndimage.sum(nucleo, rot, index=np.arange(1, n + 1))
pequenos = np.isin(rot, np.nonzero(tam < 2)[0] + 1)
nucleo &= ~pequenos

dist_nucleo, (iy, ix) = ndimage.distance_transform_edt(~nucleo, return_indices=True)
S = C[iy, ix]                       # cor sólida do núcleo mais próximo
v = 255.0 - S
u = 255.0 - C
cobertura = np.clip((u * v).sum(axis=2) / np.maximum((v * v).sum(axis=2), 1e-6), 0, 1)

alfa = np.where(nucleo, 1.0, cobertura)
alfa[(~nucleo) & (dist_nucleo > 2.5)] = 0.0
alfa[alfa < 0.12] = 0.0
cor = np.where(nucleo[..., None], C, S)

saida = np.dstack([np.clip(np.round(cor), 0, 255), np.round(alfa * 255)]).astype(np.uint8)
saida[saida[..., 3] == 0, :3] = 255  # pixel transparente com cor neutra (sem sujeira em reamostragem)
for d in DESTINOS:
    Image.fromarray(saida, 'RGBA').save(d)

# conferência: sobre o papel #FEFEFE, o fundo tem que ficar liso e a tinta igual à original
papel = np.full_like(C, 254.0)
a = saida[..., 3:4] / 255.0
comp = saida[..., :3] * a + papel * (1 - a)
fundo = alfa == 0
tinta = nucleo
print(f'pixels de tinta: {int(tinta.sum())}, anel de antialias: {int(((alfa > 0) & ~tinta).sum())}, fundo transparente: {int(fundo.sum())}')
print('fundo composto: min', comp[fundo].min(), 'max', comp[fundo].max())
print('tinta: diferença máx. para a original', float(np.abs(comp[tinta] - C[tinta]).max()))
for nome, (x, y) in {'gota': (95, 195), 'L': (200, 200), 'amarelo': (40, 166), 'verde': (56, 131), 'azul': (87, 108), 'roxo': (126, 106), 'Personalizados': (330, 257)}.items():
    print(f'  {nome:15s} original {C[y, x].astype(int)} -> logo alfa {saida[y, x]}')
