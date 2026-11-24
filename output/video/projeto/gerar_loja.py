"""Gera compositions/loja.html (14.976–61.9 s do filme): o cliente no celular + a caneca em close.

Tudo em tempo de FILME aqui; o arquivo grava em tempo local (filme − T0).
Os trechos do celular vêm de assets/video/celular.mp4 (screencast 390x844 do fluxo real,
com a rede respondida por dados falsos). A caneca vem do stop-motion DPR 3 já sincronizado.
"""
from pathlib import Path

T0 = 14.976
FIM = 61.9


def L(t):
    return round(t - T0, 4)


# ---- Trechos do celular: (filme_ini, filme_fim, midia_ini, velocidade) ----
TRECHOS = [
    (14.976, 22.176, 1.00, 1.0),     # catálogo → toque em Personalizar
    (22.176, 25.8385, 8.20, 1.6),    # produto → estilo "Foto e nome" → Continuar
    (25.8385, 32.95, 15.95, 1.0),    # preencher: foto + nome (a caneca grande acompanha)
    (39.55, 42.80, 24.40, 1.0),      # cores → "Quero aprovar a arte" → Adicionar
    (42.80, 44.95, 31.95, 1.0),      # sacola → Confirmar
    (44.95, 47.45, 34.10, 1.0),      # finalizar pedido (fio de tinta)
    (47.45, 49.8875, 36.60, 2.4),    # dados (acelerado)
    (49.8875, 52.2404, 44.30, 1.7),  # retirada + Pix
    (52.2404, 54.8904, 49.25, 1.0),  # Finalizar → "Pedido #1060 realizado!"
    (54.8904, 58.65, 51.90, 1.0),    # Acompanhar pedido → "Pedido recebido"
]
# Quadros 2x (mesmo estado do vídeo) para os closes nítidos
QUADROS = [
    ('cel-realizado', 53.80, 55.95),
    ('cel-recebido', 57.30, 58.59),
    ('cel-producao', 58.59, 60.24),
    ('cel-pronto', 60.24, FIM),
]
# Toques: (filme, x, y) em px CSS da tela 390x844
TOQUES = [
    (22.027, 103, 436), (24.914, 113, 616), (25.494, 195, 690), (26.0275, 211, 428), (29.14, 211, 542),
    (41.181, 195, 547), (42.676, 269, 804), (44.832, 289, 808), (47.488, 219, 480), (48.27, 219, 572),
    (49.018, 219, 664), (50.033, 184, 271), (51.483, 144, 418), (52.354, 219, 713), (56.173, 195, 472),
]
# Frases (filme_ini, filme_fim, linhas, palavra de destaque, entrada)
FRASES = [
    ('lj-l3', 15.75, 19.30, ['Seu cliente', 'escolhe a peça.'], None, 'palavra-desfoque'),
    ('lj-l5', 36.15, 39.45, ['Do seu', 'jeito.'], 'jeito.', 'linha-desfoque'),
    ('lj-l6', 40.10, 42.75, ['Aprovação', 'de arte,', 'se quiser.'], None, 'cinza-tinta'),
    ('lj-l7', 47.55, 51.20, ['Sem precisar', 'chamar no', 'WhatsApp.'], None, 'palavra-desfoque'),
    ('lj-l8', 56.45, 59.95, ['E acompanha', 'cada etapa.'], 'etapa.', 'linha-desfoque'),
]
# Posição do celular (centro x) ao longo do filme: 1240 com frase ao lado, 960 sozinho
MOV_CEL = [
    (19.35, 0.6, 960), (25.55, 0.6, 1240), (42.80, 0.6, 960), (47.20, 0.6, 1240),
    (51.25, 0.6, 960), (56.20, 0.6, 1240),
]

CEL_W, CEL_H = 390, 844
BORDA = 22

tl = []
add = tl.append

# ---- Celular: posição, chicotes e closes ----
add("tl.fromTo('#lj-cel', { x: 0, y: 0 }, { x: 0, y: 0, duration: 0.01 }, 0)")
for t, d, cx in MOV_CEL:
    add(f"tl.to('#lj-cel', {{ x: {cx - 1240}, duration: {d}, ease: 'power2.inOut' }}, {L(t)})")
# sai em chicote para a direita (a caneca assume) e volta da direita
add(f"tl.to('#lj-cel', {{ x: 1100, filter: 'blur(14px)', duration: 0.36, ease: 'power3.in' }}, {L(32.44)})")
add(f"tl.fromTo('#lj-cel', {{ x: 1100, filter: 'blur(14px)' }}, {{ x: 0, filter: 'blur(0px)', duration: 0.5, ease: 'expo.out', immediateRender: false }}, {L(39.55)})")
# closes: a câmera se aproxima do celular inteiro (a tela mostra o quadro 2x, nítido)
add(f"tl.set('#lj-cel', {{ transformOrigin: '217px 382px' }}, {L(53.0)})")
add(f"tl.fromTo('#lj-cel', {{ scale: 1 }}, {{ scale: 1.28, duration: 0.6, ease: 'expo.out', immediateRender: false }}, {L(53.85)})")
add(f"tl.to('#lj-cel', {{ scale: 1, duration: 0.38, ease: 'power2.inOut' }}, {L(55.55)})")
add(f"tl.set('#lj-cel', {{ transformOrigin: '217px 330px' }}, {L(56.9)})")
add(f"tl.fromTo('#lj-cel', {{ scale: 1 }}, {{ scale: 1.26, duration: 0.65, ease: 'expo.out', immediateRender: false }}, {L(57.32)})")
# troca vídeo → quadro 2x com um fio de dissolve (mesmo estado, só muda a nitidez)
for nome, ini, fim in QUADROS:
    add(f"tl.fromTo('#lj-q-{nome}-img', {{ opacity: 0 }}, {{ opacity: 1, duration: {0.1 if nome == 'cel-realizado' or nome == 'cel-recebido' else 0.0001}, ease: 'none' }}, {L(ini)})")

# ---- Caneca em close (stop-motion 1170 px) ----
ESC0 = 700 / 1170
add(f"tl.fromTo('#lj-caneca', {{ x: -1300, y: 0, scale: {ESC0:.4f}, filter: 'blur(16px)' }}, {{ x: 0, y: 0, scale: {ESC0:.4f}, filter: 'blur(0px)', duration: 0.75, ease: 'expo.out' }}, {L(25.85)})")
add(f"tl.to('#lj-caneca', {{ x: 530, y: -5, scale: 0.78, duration: 0.95, ease: 'power3.inOut' }}, {L(32.44)})")
add(f"tl.to('#lj-caneca', {{ x: -1500, filter: 'blur(16px)', duration: 0.34, ease: 'power3.in' }}, {L(39.28)})")

# ---- Toques (pontinho suave, como "mostrar toques") ----
for i, (t, x, y) in enumerate(TOQUES):
    add(f"tl.fromTo('#lj-t{i} i', {{ scale: 0.55, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.08, ease: 'power2.out' }}, {L(t)})")
    add(f"tl.to('#lj-t{i} i', {{ scale: 1.25, opacity: 0, duration: 0.3, ease: 'power2.out' }}, {L(t + 0.14)})")

# ---- Frases ----
frases_html = []
for fid, ini, fim, linhas, destaque, entrada in FRASES:
    palavras = []
    html_linhas = []
    k = 0
    for lin in linhas:
        spans = []
        for w in lin.split():
            cls = 'lj-p lj-acento' if w == destaque else 'lj-p'
            spans.append(f'<span id="{fid}-w{k}" class="{cls}">{w}</span>')
            palavras.append(k)
            k += 1
        html_linhas.append(f'<span class="lj-linha">{" ".join(spans)}</span>')
    frases_html.append(
        f'<div id="{fid}" class="lj-frase clip" data-start="{L(ini)}" data-duration="{round(fim - ini + 0.25, 3)}"><div id="{fid}-in" class="lj-frase-in">{"".join(html_linhas)}</div></div>'
    )
    if entrada == 'palavra-desfoque':
        for j in palavras:
            add(f"tl.fromTo('#{fid}-w{j}', {{ opacity: 0, filter: 'blur(8px)' }}, {{ opacity: 1, filter: 'blur(0px)', duration: 0.15, ease: 'power3.out' }}, {L(ini) + j * 0.075:.3f})")
    elif entrada == 'cinza-tinta':
        for j in palavras:
            add(f"tl.fromTo('#{fid}-w{j}', {{ opacity: 0.0, color: '#D0D0D0' }}, {{ opacity: 1, color: '#3D3D3D', duration: 0.2, ease: 'power2.out' }}, {L(ini) + j * 0.09:.3f})")
    else:
        add(f"tl.fromTo('#{fid}-in', {{ opacity: 0, filter: 'blur(10px)' }}, {{ opacity: 1, filter: 'blur(0px)', duration: 0.2, ease: 'power3.out' }}, {L(ini)})")
    add(f"tl.to('#{fid}-in', {{ opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in' }}, {L(fim - 0.2)})")

# ---- Saída em chicote para o painel ----
add(f"tl.to('#lj-mundo', {{ x: -1920, filter: 'blur(18px)', duration: 0.42, ease: 'power3.in' }}, {L(61.3)})")

# ---- HTML ----
videos = []
for i, (ini, fim, m0, vel) in enumerate(TRECHOS):
    videos.append(
        f'<video id="lj-v{i}" class="clip lj-midia" data-start="{L(ini)}" data-duration="{round(fim - ini, 4)}" data-media-start="{m0}" data-playback-rate="{vel}" data-track-index="{2 + (i % 2)}" muted playsinline src="assets/video/celular.mp4" style="z-index:{2 + i}"></video>'
    )
quadros = []
for j, (nome, ini, fim) in enumerate(QUADROS):
    quadros.append(
        f'<div id="lj-q-{nome}" class="clip lj-midia" data-start="{L(ini)}" data-duration="{round(fim - ini, 4)}" style="z-index:{20 + j}"><img id="lj-q-{nome}-img" src="assets/img/{nome}.png" alt="" /></div>'
    )
toques = ''.join(
    f'<div id="lj-t{i}" class="clip lj-toque" data-start="{L(t)}" data-duration="0.5" style="left:{x - 23}px;top:{y - 23}px"><i></i></div>'
    for i, (t, x, y) in enumerate(TOQUES)
)

html = f'''<template>
  <style>
    @font-face {{ font-family: 'Layne Montserrat'; src: url('assets/fonts/montserrat-latin-wght-normal.woff2') format('woff2'); font-weight: 100 900; }}
    #root {{ position: absolute; inset: 0; overflow: hidden; }}
    #lj-mundo {{ position: absolute; inset: 0; }}
    #lj-chao {{ position: absolute; inset: 0; background: #FFFFFF; }}
    #lj-chao-sombra {{ position: absolute; left: 0; right: 0; bottom: 0; height: 260px; background: linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.035)); }}
    /* Caneca (stop-motion 1170x1200): a página branca some no chão com multiply */
    #lj-caneca {{ position: absolute; left: {600 - 585}px; top: {545 - 600}px; width: 1170px; height: 1200px; transform-origin: 585px 600px; }}
    #lj-caneca-luz {{ position: absolute; inset: -120px; border-radius: 50%; background: radial-gradient(ellipse at 50% 50%, rgba(255,255,255,1) 0%, rgba(255,255,255,0.9) 45%, rgba(255,255,255,0) 70%); }}
    #lj-caneca-v {{ position: absolute; left: 0; top: 0; width: 1170px; height: 1200px; mix-blend-mode: multiply; }}
    /* Celular genérico desenhado em código (sem marca) */
    #lj-cel {{ position: absolute; left: {1240 - (CEL_W + 2 * BORDA) / 2}px; top: {540 - (CEL_H + 2 * BORDA) / 2}px; width: {CEL_W + 2 * BORDA}px; height: {CEL_H + 2 * BORDA}px; }}
    #lj-cel-sombra {{ position: absolute; left: 30px; right: 30px; bottom: -26px; height: 60px; border-radius: 50%; background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.32), rgba(0,0,0,0) 70%); filter: blur(8px); }}
    #lj-cel-corpo {{ position: absolute; inset: 0; border-radius: 66px; background: linear-gradient(145deg, #3a3a3c 0%, #1c1c1e 35%, #111113 70%, #2c2c2e 100%);
      box-shadow: 0 50px 90px -30px rgba(0,0,0,0.45), 0 18px 36px -12px rgba(0,0,0,0.30), inset 0 0 0 1.5px rgba(255,255,255,0.10), inset 0 0 0 5px #0d0d0e; }}
    .lj-botao {{ position: absolute; width: 5px; border-radius: 3px; background: linear-gradient(90deg, #2a2a2c, #4a4a4c); }}
    #lj-tela {{ position: absolute; left: {BORDA}px; top: {BORDA}px; width: {CEL_W}px; height: {CEL_H}px; border-radius: 46px; overflow: hidden; background: #FFFFFF; transform: translateZ(0); }}
    #lj-zoom {{ position: absolute; inset: 0; transform-origin: 195px 360px; }}
    .lj-midia {{ position: absolute; left: 0; top: 0; width: {CEL_W}px; height: {CEL_H}px; object-fit: cover; }}
    .lj-midia img {{ width: {CEL_W}px; height: {CEL_H}px; display: block; }}
    .lj-toque {{ position: absolute; width: 46px; height: 46px; z-index: 40; }}
    .lj-toque i {{ position: absolute; inset: 0; border-radius: 50%; background: rgba(255,255,255,0.55); border: 2px solid rgba(61,61,61,0.28); box-shadow: 0 2px 10px rgba(0,0,0,0.18); display: block; }}
    #lj-camera {{ position: absolute; left: {BORDA + CEL_W / 2 - 9}px; top: {BORDA + 13}px; width: 18px; height: 18px; border-radius: 50%; background: radial-gradient(circle at 40% 40%, #2b3350 0%, #0a0a0c 60%); box-shadow: 0 0 0 2px #050506; z-index: 45; }}
    #lj-vidro {{ position: absolute; left: {BORDA}px; top: {BORDA}px; width: {CEL_W}px; height: {CEL_H}px; border-radius: 46px; pointer-events: none; z-index: 46;
      background: linear-gradient(118deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.04) 22%, rgba(255,255,255,0) 38%); }}
    .lj-frase {{ position: absolute; left: 140px; top: 0; width: 820px; height: 1080px; display: flex; align-items: center; z-index: 30; }}
    .lj-frase-in {{ display: flex; flex-direction: column; gap: 4px; font-family: 'Layne Montserrat', sans-serif; font-weight: 800; font-size: 86px; line-height: 1.06; letter-spacing: -0.03em; color: #3D3D3D; }}
    .lj-linha {{ display: block; white-space: nowrap; }}
    .lj-p {{ display: inline-block; }}
    .lj-acento {{ color: #F4274F; }}
  </style>
  <div id="root" data-composition-id="loja" data-width="1920" data-height="1080">
    <div id="lj-mundo">
      <div id="lj-chao"></div>
      <div id="lj-caneca" data-layout-allow-overflow>
        <div id="lj-caneca-luz"></div>
        <video id="lj-caneca-v" class="clip" data-start="{L(25.8385)}" data-duration="{round(40.10 - 25.8385, 4)}" data-media-start="0" data-track-index="4" muted playsinline src="assets/video/caneca-sinc.mp4"></video>
      </div>
      <div id="lj-cel" data-layout-allow-overflow>
        <div id="lj-cel-sombra"></div>
        <div id="lj-cel-corpo"></div>
        <div class="lj-botao" style="left:-4px;top:190px;height:64px"></div>
        <div class="lj-botao" style="left:-4px;top:270px;height:64px"></div>
        <div class="lj-botao" style="right:-4px;top:230px;height:96px"></div>
        <div id="lj-tela">
          <div id="lj-zoom">
            {''.join(videos)}
            {''.join(quadros)}
            {toques}
          </div>
        </div>
        <div id="lj-vidro"></div>
        <div id="lj-camera"></div>
      </div>
      {''.join(frases_html)}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }})
    {chr(10).join('    ' + l for l in tl).strip()}
    window.__timelines['loja'] = tl
  </script>
</template>
'''
Path('compositions/loja.html').write_text(html, encoding='utf-8')
print('loja.html ok', len(tl), 'tweens', len(TRECHOS), 'trechos')
