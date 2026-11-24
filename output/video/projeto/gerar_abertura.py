"""Gera compositions/abertura.html (0–15.7 s do filme).

Conversa que vira enxurrada → a gota cai → a logo se monta → "Agora o pedido nasce no site."
→ a gota mergulha na câmera e pousa na gota do cabeçalho do site, já no celular.
"""
from pathlib import Path

# ---- Geometria da logo (PNG 662x362, exibido a 1.1x) ----
S = 1.1
LOGO_X, LOGO_Y = 619.0, 320.0  # canto do PNG no quadro
GOTA = dict(x=LOGO_X + 70.5 * S, y=LOGO_Y + 135 * S, w=66 * S, h=87 * S)
CX, CY = GOTA['x'] + GOTA['w'] / 2, GOTA['y'] + GOTA['h'] * 0.575  # centroide da gota
PINGOS = [  # (cor, cx, cy) no PNG
    ('#FDD10F', 39.6, 165.5),
    ('#05AF3E', 55.6, 130.6),
    ('#0091D8', 86.8, 107.6),
    ('#723A9E', 126.1, 105.8),
]
D_PINGO = 22 * S
CAM = 2.6  # zoom no impacto
CAM_X, CAM_Y = 960 - CX, 540 - CY
# Gota do cabeçalho no celular (captura 2x: x[53,80] y[52,87] → CSS 17.5 px de altura)
TELA_X, TELA_Y = 1240 - 195, 540 - 422
ALVO_X, ALVO_Y = TELA_X + 33.1, TELA_Y + 35.6
ALVO_S = 17.5 / GOTA['h']

# ---- Conversa (o jeito antigo) ----
BOLHAS = [
    ('c', 'Oi! Quanto fica a caneca com foto?', None),
    ('l', 'Oi! Me manda a foto por aqui?', None),
    ('c', 'Mandei! Dá pra colocar o nome?', None),
    ('l', 'Dá sim! Qual nome?', None),
    ('c', 'Mel e Bento', 0.30),
    ('c', 'Ah, e se for rosa?', 0.85),
    ('l', 'Faço a arte e te mando pra aprovar', 1.35),
    ('c', 'Pode ser letra maior?', 1.80),
    ('c', 'A foto ficou cortada…', 2.20),
    ('l', 'Ajusto e te mando de novo', 2.55),
    ('c', 'Tem pra sexta?', 2.85),
    ('c', 'É Pix ou cartão?', 3.10),
    ('c', 'Retiro aí ou vocês entregam?', 3.32),
    ('c', 'Oi? Viu minha mensagem?', 3.52),
    ('c', 'Mandei outra foto', 3.70),
    ('l', 'Um minutinho…', 3.86),
    ('c', 'Quanto deu no total?', 4.00),
    ('c', 'Consegue hoje?', 4.13),
    ('c', 'Esqueci de falar o prazo', 4.25),
    ('c', 'Oi?', 4.36),
    ('c', 'Oi!!', 4.46),
]
PASSO = 104  # altura da bolha + espaço
BASE = 930   # onde fica o pé da bolha mais nova
horas = ['09:41', '09:42', '09:42', '09:43', '09:47', '09:52', '10:05', '10:31', '11:02', '11:15', '13:40',
         '14:12', '14:13', '15:20', '15:21', '15:58', '16:30', '16:31', '17:02', '17:45', '17:46']

bolhas_html = []
for k, (lado, texto, _) in enumerate(BOLHAS):
    bolhas_html.append(
        f'<div class="ab-bolha ab-{lado}" id="ab-b{k}" style="top:{k * PASSO}px"><span>{texto}</span><small>{horas[k]}</small></div>'
    )
visiveis_inicio = 4


def pos_pilha(n):
    """translateY da pilha quando há n bolhas visíveis (a última com o pé em BASE)."""
    return BASE - n * PASSO + 18


tl = []
add = tl.append
# Pilha: estado inicial com 4 bolhas; cada chegada sobe a pilha
add(f"tl.fromTo('#ab-pilha', {{ y: {pos_pilha(visiveis_inicio)} }}, {{ y: {pos_pilha(visiveis_inicio)}, duration: 0.01 }}, 0)")
for k, (lado, texto, t) in enumerate(BOLHAS):
    if t is None:
        add(f"tl.set('#ab-b{k}', {{ opacity: 1, scale: 1 }}, 0)")
        continue
    add(f"tl.fromTo('#ab-b{k}', {{ opacity: 0, scale: 0.86, y: 40 }}, {{ opacity: 1, scale: 1, y: 0, duration: 0.32, ease: 'expo.out' }}, {t})")
    prox = next((b[2] for b in BOLHAS[k + 1:] if b[2] is not None), None)
    dur = 0.34 if prox is None else min(0.34, round(prox - t - 0.005, 3))
    add(f"tl.to('#ab-pilha', {{ y: {pos_pilha(k + 1)}, duration: {dur}, ease: 'expo.out' }}, {t})")
# Câmera aperta devagar (tensão), depois desfoca e escurece para a frase
add("tl.fromTo('#ab-conversa-cam', { scale: 1 }, { scale: 1.1, duration: 5.9, ease: 'power1.in' }, 0)")
add("tl.fromTo('#ab-pilha-foco', { filter: 'blur(0px)' }, { filter: 'blur(9px)', duration: 0.45, ease: 'power2.inOut' }, 3.3)")
add("tl.fromTo('#ab-escurece', { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.inOut' }, 3.3)")
# Frase 1, palavra a palavra com desfoque
for i in range(4):
    add(f"tl.fromTo('#ab-l1-w{i}', {{ opacity: 0, filter: 'blur(8px)' }}, {{ opacity: 1, filter: 'blur(0px)', duration: 0.16, ease: 'power3.out' }}, {3.48 + i * 0.09:.3f})")
add("tl.to('#ab-l1', { opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in' }, 5.72)")
# A gota cai (câmera lenta que acelera), esticada pela velocidade
gw, gh = GOTA['w'] * CAM, GOTA['h'] * CAM
topo_final = 540 - gh * 0.575
add(f"tl.fromTo('#ab-queda', {{ y: -150, scaleY: 1.1, scaleX: 0.93 }}, {{ y: {topo_final:.1f}, scaleY: 1.06, scaleX: 0.96, duration: 1.776, ease: 'power1.in' }}, 5.70)")
add("tl.set('#ab-queda', { opacity: 0 }, 7.476)")
# Impacto: o papel se abre a partir do ponto da gota
add("tl.fromTo('#ab-papel', { clipPath: 'circle(0px at 960px 540px)' }, { clipPath: 'circle(2300px at 960px 540px)', duration: 0.34, ease: 'expo.out' }, 7.476)")
add(f"tl.fromTo('#ab-cam', {{ scale: {CAM}, x: {CAM_X:.2f}, y: {CAM_Y:.2f} }}, {{ scale: {CAM}, x: {CAM_X:.2f}, y: {CAM_Y:.2f}, duration: 0.01 }}, 7.476)")
add(f"tl.to('#ab-cam', {{ scale: 1, x: 0, y: 0, duration: 1.45, ease: 'power3.inOut' }}, 7.6)")
add("tl.fromTo('#ab-gota-forma', { scaleX: 1.2, scaleY: 0.78 }, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, 0.5)' }, 7.476)")
add("tl.fromTo('#ab-gota', { opacity: 1 }, { opacity: 1, duration: 0.01 }, 7.476)")
add("tl.fromTo('#ab-onda', { scale: 0.2, opacity: 0.7 }, { scale: 1.6, opacity: 0, duration: 0.7, ease: 'expo.out' }, 7.476)")
# respingos rosa (somem) e os pingos CMYK (vão para a logo)
import math
satelites = []
for i in range(9):
    ang = math.radians(-165 + i * (150 / 8))
    dist = 70 + (i * 37) % 60
    satelites.append((i, math.cos(ang) * dist, math.sin(ang) * dist, 5 + (i * 3) % 6))
for i, dx, dy, r in satelites:
    add(f"tl.fromTo('#ab-sat{i}', {{ x: 0, y: 0, scale: 1, opacity: 1 }}, {{ x: {dx:.1f}, y: {dy:.1f}, scale: 0.2, opacity: 0, duration: 0.55, ease: 'expo.out' }}, {7.49 + i * 0.012:.3f})")
for j, (cor, px, py) in enumerate(PINGOS):
    fx, fy = LOGO_X + px * S, LOGO_Y + py * S
    add(f"tl.fromTo('#ab-p{j}', {{ x: {CX - fx:.1f}, y: {CY - fy:.1f}, scale: 0.3, opacity: 0 }}, {{ x: 0, y: 0, scale: 1, opacity: 1, duration: 0.75, ease: 'expo.out' }}, {7.53 + j * 0.05:.2f})")
# Assinatura em tinta: a palavra entra da esquerda para a direita
add("tl.fromTo('#ab-logo-texto', { clipPath: 'inset(0% 100% 0% 24.2%)', filter: 'blur(6px)' }, { clipPath: 'inset(0% 0% 0% 24.2%)', filter: 'blur(0px)', duration: 0.7, ease: 'power3.out' }, 8.55)")
# Troca vetor → logo original (parado, a 1x)
add("tl.fromTo('#ab-logo-marca', { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'none' }, 9.08)")
add("tl.to(['#ab-gota', '.ab-pingo'], { opacity: 0, duration: 0.22, ease: 'none' }, 9.08)")
# Saída da logo: a palavra se apaga; a gota fica (é ela que leva o filme adiante)
add("tl.to('#ab-logo-texto', { opacity: 0, filter: 'blur(8px)', duration: 0.26, ease: 'power2.in' }, 10.9)")
add("tl.to('#ab-gota', { opacity: 1, duration: 0.12, ease: 'none' }, 10.9)")
add("tl.to('#ab-logo-marca', { opacity: 0, duration: 0.12, ease: 'none' }, 10.94)")
add("tl.fromTo('.ab-pingo', { opacity: 1 }, { opacity: 0, scale: 0, duration: 0.3, ease: 'power3.in', stagger: 0.03 }, 10.98)")
add(f"tl.to('#ab-gota', {{ x: {960 - CX:.2f}, y: {380 - CY:.2f}, scale: 1.6, duration: 0.62, ease: 'power3.inOut' }}, 11.0)")
# Frase 2: palavra a palavra, do cinza para a tinta
for i in range(6):
    add(f"tl.fromTo('#ab-l2-w{i}', {{ opacity: 0, color: '#C9C9C9' }}, {{ opacity: 1, color: '{'#F4274F' if i == 5 else '#3D3D3D'}', duration: 0.18, ease: 'power2.out' }}, {11.5 + i * 0.085:.3f})")
add("tl.to('#ab-l2', { opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in' }, 13.82)")
# Mergulho: a gota cresce até cobrir a tela de rosa…
add("tl.to('#ab-gota', { scale: 48, duration: 0.62, ease: 'power3.in' }, 13.98)")
add("tl.to('#ab-papel-chao', { opacity: 0, duration: 0.05, ease: 'none' }, 14.85)")
# …e encolhe até virar a gota do cabeçalho do site, no celular
add(f"tl.to('#ab-gota', {{ x: {ALVO_X - CX:.2f}, y: {ALVO_Y - CY:.2f}, scale: {ALVO_S:.4f}, duration: 0.6, ease: 'expo.out' }}, 14.976)")
add("tl.to('#ab-gota', { opacity: 0, duration: 0.12, ease: 'none' }, 15.56)")
# Faixas de cinema recolhem quando o produto aparece
add("tl.fromTo('#ab-barra-topo', { y: 0 }, { y: -150, duration: 0.5, ease: 'power2.inOut' }, 14.98)")
add("tl.fromTo('#ab-barra-base', { y: 0 }, { y: 150, duration: 0.5, ease: 'power2.inOut' }, 14.98)")

SVG_GOTA = '''<svg viewBox="0 0 66 87" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <radialGradient id="{id}-luz" cx="36%" cy="58%" r="72%">
      <stop offset="0" stop-color="#FF6283"/>
      <stop offset="0.55" stop-color="#F6264E"/>
      <stop offset="1" stop-color="#C4173F"/>
    </radialGradient>
  </defs>
  <path d="M33 0 L7.2 32.5 A33 33 0 1 0 58.8 32.5 Z" fill="{fill}"/>
  <path d="M56.4 55 A23.5 23.5 0 0 1 33.8 76.5" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" fill="none"/>
</svg>'''

linha1 = ''.join(f'<span id="ab-l1-w{i}" class="ab-palavra">{w}</span> ' for i, w in enumerate('Cada caneca, uma conversa.'.split()))
linha2 = ''.join(f'<span id="ab-l2-w{i}" class="ab-palavra">{w}</span> ' for i, w in enumerate('Agora o pedido nasce no site.'.split()))

pingos_html = ''.join(
    f'<div class="ab-pingo" id="ab-p{j}" style="left:{LOGO_X + px * S - D_PINGO / 2:.1f}px;top:{LOGO_Y + py * S - D_PINGO / 2:.1f}px;width:{D_PINGO:.1f}px;height:{D_PINGO:.1f}px;background:{cor}"></div>'
    for j, (cor, px, py) in enumerate(PINGOS)
)
base_x, base_y = CX, GOTA['y'] + GOTA['h']
sat_html = ''.join(
    f'<div class="ab-sat" id="ab-sat{i}" style="left:{base_x - r / 2:.1f}px;top:{base_y - 6 - r / 2:.1f}px;width:{r}px;height:{r}px"></div>'
    for i, dx, dy, r in satelites
)

html = f'''<template>
  <style>
    @font-face {{ font-family: 'Layne Montserrat'; src: url('assets/fonts/montserrat-latin-wght-normal.woff2') format('woff2'); font-weight: 100 900; }}
    @font-face {{ font-family: 'Layne Nunito'; src: url('assets/fonts/nunito-sans-latin-wght-normal.woff2') format('woff2'); font-weight: 200 1000; }}
    #root {{ position: absolute; inset: 0; overflow: hidden; }}
    #ab-conversa {{ position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 42%, #4a4a4a 0%, #343434 55%, #262626 100%); }}
    #ab-conversa-cam {{ position: absolute; inset: 0; transform-origin: 960px 620px; }}
    #ab-pilha-foco {{ position: absolute; inset: 0; }}
    #ab-pilha {{ position: absolute; left: 520px; top: 0; width: 880px; height: {len(BOLHAS) * PASSO}px; }}
    .ab-bolha {{ position: absolute; max-width: 640px; padding: 20px 30px 22px; border-radius: 30px; font-family: 'Layne Nunito', sans-serif; font-weight: 600; font-size: 33px; line-height: 1.25; display: flex; align-items: flex-end; gap: 18px; opacity: 0; box-shadow: 0 6px 18px rgba(0,0,0,0.18); }}
    .ab-bolha small {{ font-size: 19px; font-weight: 600; opacity: 0.55; white-space: nowrap; transform: translateY(2px); }}
    .ab-c {{ left: 0; background: #FFFFFF; color: #3D3D3D; border-bottom-left-radius: 8px; transform-origin: 0% 100%; }}
    .ab-l {{ right: 0; background: #FDE9ED; color: #B3123A; border-bottom-right-radius: 8px; transform-origin: 100% 100%; }}
    #ab-escurece {{ position: absolute; inset: 0; background: rgba(22,22,22,0.62); }}
    .ab-linha {{ position: absolute; left: 0; right: 0; text-align: center; font-family: 'Layne Montserrat', sans-serif; font-weight: 800; letter-spacing: -0.025em; }}
    .ab-palavra {{ display: inline-block; }}
    #ab-l1 {{ top: 472px; font-size: 112px; color: #FFFFFF; }}
    #ab-queda {{ position: absolute; left: {960 - gw / 2:.1f}px; top: 0; width: {gw:.1f}px; height: {gh:.1f}px; transform-origin: 50% 57.5%; filter: drop-shadow(0 18px 30px rgba(0,0,0,0.35)); }}
    #ab-papel-clip, #ab-papel {{ position: absolute; inset: 0; }}
    #ab-barras {{ position: absolute; inset: 0; pointer-events: none; }}
    #ab-papel-chao {{ position: absolute; inset: 0; background: #FEFEFE; }}
    #ab-cam {{ position: absolute; inset: 0; transform-origin: {CX:.2f}px {CY:.2f}px; }}
    #ab-logo-texto, #ab-logo-marca {{ position: absolute; left: {LOGO_X}px; top: {LOGO_Y}px; width: {662 * S:.1f}px; height: {362 * S:.1f}px; }}
    #ab-logo-marca {{ clip-path: inset(0% 75.8% 0% 0%); }}
    #ab-gota {{ position: absolute; left: {GOTA['x']:.2f}px; top: {GOTA['y']:.2f}px; width: {GOTA['w']:.2f}px; height: {GOTA['h']:.2f}px; transform-origin: 50% 57.5%; }}
    #ab-gota-forma {{ position: absolute; inset: 0; transform-origin: 50% 100%; }}
    .ab-pingo {{ position: absolute; border-radius: 50%; }}
    .ab-sat {{ position: absolute; border-radius: 50%; background: #F6264E; }}
    #ab-onda {{ position: absolute; left: {base_x - 110:.1f}px; top: {base_y - 30:.1f}px; width: 220px; height: 60px; border-radius: 50%; border: 3px solid rgba(246,38,78,0.55); }}
    #ab-l2 {{ top: 548px; font-size: 92px; color: #3D3D3D; }}
    .ab-barra {{ position: absolute; left: 0; width: 1920px; height: 139px; background: #0B0B0B; }}
    #ab-barra-topo {{ top: 0; }}
    #ab-barra-base {{ top: 941px; }}
  </style>
  <div id="root" data-composition-id="abertura" data-width="1920" data-height="1080">
    <div id="ab-conversa" class="clip" data-start="0" data-duration="8.0" data-layout-allow-overflow data-layout-allow-overlap>
      <div id="ab-conversa-cam">
        <div id="ab-pilha-foco" data-layout-ignore><div id="ab-pilha" data-layout-ignore>{''.join(bolhas_html)}</div></div>
      </div>
      <div id="ab-escurece" data-layout-allow-occlusion data-layout-ignore></div>
      <div id="ab-l1" class="ab-linha">{linha1}</div>
      <div id="ab-queda">{SVG_GOTA.format(id='q', fill='url(#q-luz)')}</div>
    </div>
    <div id="ab-papel-clip" class="clip" data-start="7.476" data-duration="8.224" data-layout-allow-overflow data-layout-allow-overlap>
     <div id="ab-papel">
      <div id="ab-papel-chao"></div>
      <div id="ab-cam">
        <img id="ab-logo-texto" src="assets/img/logo-layne-alfa.png" alt="" />
        <img id="ab-logo-marca" src="assets/img/logo-layne-marca-alfa.png" alt="Layne Personalizados" />
        <div id="ab-onda"></div>
        {sat_html}
        {pingos_html}
        <div id="ab-gota"><div id="ab-gota-forma">{SVG_GOTA.format(id='g', fill='url(#g-luz)')}</div></div>
      </div>
      <div id="ab-l2" class="ab-linha">{linha2}</div>
     </div>
    </div>
    <div id="ab-barras" class="clip" data-start="0" data-duration="15.7" data-layout-ignore>
      <div id="ab-barra-topo" class="ab-barra"></div>
      <div id="ab-barra-base" class="ab-barra"></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }})
    {chr(10).join('    ' + l for l in tl).strip()}
    window.__timelines['abertura'] = tl
  </script>
</template>
'''
Path('compositions/abertura.html').write_text(html, encoding='utf-8')
print('abertura.html ok', len(tl), 'tweens')
