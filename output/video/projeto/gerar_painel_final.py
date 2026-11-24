"""Gera compositions/painel.html (61.3–69.9 s) e compositions/final.html (69.4–77.6 s)."""
import math
from pathlib import Path

# =============================== PAINEL ===============================
T0 = 61.3


def L(t):
    return round(t - T0, 4)


ESC = 0.74
TW, TH = 1440 * ESC, 900 * ESC
BEZ = 16
MX, MY = 760, 150  # canto do corpo do monitor
TRECHOS = [
    (61.3, 63.98, 1.77, 1.0),      # visão geral (entra a tela)
    (63.98, 66.444, 4.45, 1.4),    # a dica percorre o gráfico de vendas
    (66.444, 69.9, 8.3, 1.75),     # desce até a fila de produção e abre o leque de aprovações
]
tl = []
add = tl.append
add(f"tl.fromTo('#pn-mundo', {{ x: 1920, filter: 'blur(18px)' }}, {{ x: 0, filter: 'blur(0px)', duration: 0.56, ease: 'expo.out' }}, {L(61.34)})")
linhas = ['Do seu lado,', 'tudo num', 'painel.']
k = 0
spans = []
for lin in linhas:
    ws = []
    for w in lin.split():
        cls = 'pn-p pn-acento' if w == 'painel.' else 'pn-p'
        ws.append(f'<span id="pn-w{k}" class="{cls}">{w}</span>')
        add(f"tl.fromTo('#pn-w{k}', {{ opacity: 0, filter: 'blur(8px)' }}, {{ opacity: 1, filter: 'blur(0px)', duration: 0.15, ease: 'power3.out' }}, {L(61.95) + k * 0.08:.3f})")
        k += 1
    spans.append(f'<span class="pn-linha">{" ".join(ws)}</span>')
add(f"tl.to('#pn-l9-in', {{ opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in' }}, {L(65.0)})")
# a câmera se aproxima da fila de produção e das aprovações
add(f"tl.fromTo('#pn-cam', {{ x: 0, scale: 1 }}, {{ x: -315, scale: 1.2, duration: 1.1, ease: 'power2.inOut', immediateRender: false }}, {L(65.15)})")
add(f"tl.set('#pn-cam', {{ x: 0, scale: 1 }}, 0)")

videos = ''.join(
    f'<video id="pn-v{i}" class="clip pn-midia" data-start="{L(a)}" data-duration="{round(b - a, 4)}" data-media-start="{m}" data-playback-rate="{v}" data-track-index="{2 + i % 2}" muted playsinline src="assets/video/painel.mp4" style="z-index:{2 + i}"></video>'
    for i, (a, b, m, v) in enumerate(TRECHOS)
)
painel = f'''<template>
  <style>
    @font-face {{ font-family: 'Layne Montserrat'; src: url('assets/fonts/montserrat-latin-wght-normal.woff2') format('woff2'); font-weight: 100 900; }}
    #root {{ position: absolute; inset: 0; overflow: hidden; }}
    #pn-mundo {{ position: absolute; inset: 0; }}
    #pn-chao {{ position: absolute; inset: 0; background:
      radial-gradient(ellipse 60% 55% at 72% 30%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 70%),
      radial-gradient(ellipse 130% 100% at 50% 40%, #F4F4F5 0%, #E9E9EB 60%, #DCDCDF 100%); }}
    #pn-cam {{ position: absolute; inset: 0; transform-origin: 1480px 600px; }}
    #pn-corpo {{ position: absolute; left: {MX}px; top: {MY}px; width: {TW + 2 * BEZ:.1f}px; height: {TH + 2 * BEZ:.1f}px; border-radius: 22px;
      background: linear-gradient(160deg, #2c2c2e, #121214 60%, #1f1f21);
      box-shadow: 0 60px 110px -40px rgba(0,0,0,0.45), 0 22px 40px -18px rgba(0,0,0,0.3), inset 0 0 0 1.5px rgba(255,255,255,0.08); }}
    #pn-tela {{ position: absolute; left: {MX + BEZ}px; top: {MY + BEZ}px; width: {TW:.1f}px; height: {TH:.1f}px; border-radius: 8px; overflow: hidden; background: #F7F7F8; }}
    #pn-escala {{ position: absolute; left: 0; top: 0; width: 1440px; height: 900px; transform: scale({ESC}); transform-origin: 0 0; }}
    .pn-midia {{ position: absolute; left: 0; top: 0; width: 1440px; height: 900px; }}
    #pn-pescoco {{ position: absolute; left: {MX + (TW + 2 * BEZ) / 2 - 60:.1f}px; top: {MY + TH + 2 * BEZ:.1f}px; width: 120px; height: 74px; background: linear-gradient(90deg, #cfcfd2, #ececee 45%, #c4c4c7); }}
    #pn-base {{ position: absolute; left: {MX + (TW + 2 * BEZ) / 2 - 190:.1f}px; top: {MY + TH + 2 * BEZ + 70:.1f}px; width: 380px; height: 20px; border-radius: 10px; background: linear-gradient(180deg, #e8e8ea, #bdbdc0); box-shadow: 0 14px 24px -10px rgba(0,0,0,0.35); }}
    #pn-vidro {{ position: absolute; left: {MX + BEZ}px; top: {MY + BEZ}px; width: {TW:.1f}px; height: {TH:.1f}px; border-radius: 8px; pointer-events: none;
      background: linear-gradient(115deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 25%, rgba(255,255,255,0) 40%); }}
    #pn-l9 {{ position: absolute; left: 100px; top: 0; width: 640px; height: 1080px; display: flex; align-items: center; z-index: 10; }}
    #pn-l9-in {{ display: flex; flex-direction: column; font-family: 'Layne Montserrat', sans-serif; font-weight: 800; font-size: 80px; line-height: 1.06; letter-spacing: -0.03em; color: #3D3D3D; }}
    .pn-linha {{ display: block; white-space: nowrap; }}
    .pn-p {{ display: inline-block; }}
    .pn-acento {{ color: #F4274F; }}
  </style>
  <div id="root" data-composition-id="painel" data-width="1920" data-height="1080">
    <div id="pn-mundo">
      <div id="pn-chao"></div>
      <div id="pn-cam" data-layout-allow-overflow>
        <div id="pn-pescoco"></div>
        <div id="pn-base"></div>
        <div id="pn-corpo"></div>
        <div id="pn-tela"><div id="pn-escala">{videos}</div></div>
        <div id="pn-vidro"></div>
      </div>
      <div id="pn-l9" class="clip" data-start="{L(61.9)}" data-duration="3.4"><div id="pn-l9-in">{''.join(spans)}</div></div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }})
    {chr(10).join('    ' + l for l in tl).strip()}
    window.__timelines['painel'] = tl
  </script>
</template>
'''
Path('compositions/painel.html').write_text(painel, encoding='utf-8')
print('painel.html ok', len(tl))

# =============================== FINAL ===============================
T1 = 69.4


def F(t):
    return round(t - T1, 4)


S = 1.1
LOGO_X, LOGO_Y = 619.0, 320.0
GOTA = dict(x=LOGO_X + 70.5 * S, y=LOGO_Y + 135 * S, w=66 * S, h=87 * S)
CX, CY = GOTA['x'] + GOTA['w'] / 2, GOTA['y'] + GOTA['h'] * 0.575
PINGOS = [('#FDD10F', 39.6, 165.5), ('#05AF3E', 55.6, 130.6), ('#0091D8', 86.8, 107.6), ('#723A9E', 126.1, 105.8)]
D = 22 * S
tf = []
a = tf.append
a(f"tl.fromTo('#fn-papel', {{ clipPath: 'circle(0px at 1500px 640px)' }}, {{ clipPath: 'circle(2300px at 1500px 640px)', duration: 0.46, ease: 'expo.out' }}, {F(69.4)})")
frase = [('Próximo passo:', None), ('Mercado Pago', 'acento'), ('e o painel completo.', None)]
k = 0
lin_html = []
for i, (txt, cls) in enumerate([('Próximo passo: Mercado Pago', None), ('e o painel completo.', None)]):
    ws = []
    for w in txt.split():
        ws.append(f'<span id="fn-w{k}" class="fn-p">{w}</span>')
        a(f"tl.fromTo('#fn-w{k}', {{ opacity: 0, filter: 'blur(8px)' }}, {{ opacity: 1, filter: 'blur(0px)', duration: 0.15, ease: 'power3.out' }}, {F(69.78) + k * 0.075:.3f})")
        k += 1
    lin_html.append(f'<span class="fn-linha">{" ".join(ws)}</span>')
a(f"tl.to('#fn-l10-in', {{ opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in' }}, {F(71.86)})")
# faixas de cinema entram para o fechamento
a(f"tl.fromTo('#fn-barra-topo', {{ y: -150 }}, {{ y: 0, duration: 0.5, ease: 'power2.inOut' }}, {F(72.0)})")
a(f"tl.fromTo('#fn-barra-base', {{ y: 150 }}, {{ y: 0, duration: 0.5, ease: 'power2.inOut' }}, {F(72.0)})")
# a gota cai e pousa no lugar dela na logo
a(f"tl.fromTo('#fn-gota', {{ y: -700, scaleY: 1.15, scaleX: 0.9, opacity: 1 }}, {{ y: 0, scaleY: 1.05, scaleX: 0.97, duration: 0.55, ease: 'power2.in' }}, {F(72.0)})")
a(f"tl.fromTo('#fn-gota-forma', {{ scaleX: 1.22, scaleY: 0.76 }}, {{ scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, 0.5)', immediateRender: false }}, {F(72.55)})")
a(f"tl.set('#fn-gota', {{ scaleY: 1, scaleX: 1 }}, {F(72.55)})")
a(f"tl.fromTo('#fn-onda', {{ scale: 0.2, opacity: 0.6 }}, {{ scale: 1.5, opacity: 0, duration: 0.65, ease: 'expo.out', immediateRender: false }}, {F(72.55)})")
base_x, base_y = CX, GOTA['y'] + GOTA['h']
sats = []
for i in range(8):
    ang = math.radians(-160 + i * (140 / 7))
    dist = 40 + (i * 23) % 36
    sats.append((i, math.cos(ang) * dist, math.sin(ang) * dist, 4 + (i * 3) % 5))
for i, dx, dy, r in sats:
    a(f"tl.fromTo('#fn-sat{i}', {{ x: 0, y: 0, opacity: 1, scale: 1 }}, {{ x: {dx:.1f}, y: {dy:.1f}, opacity: 0, scale: 0.2, duration: 0.5, ease: 'expo.out', immediateRender: false }}, {F(72.56) + i * 0.01:.3f})")
for j, (cor, px, py) in enumerate(PINGOS):
    fx, fy = LOGO_X + px * S, LOGO_Y + py * S
    a(f"tl.fromTo('#fn-p{j}', {{ x: {CX - fx:.1f}, y: {CY - fy:.1f}, scale: 0.3, opacity: 0 }}, {{ x: 0, y: 0, scale: 1, opacity: 1, duration: 0.75, ease: 'expo.out' }}, {F(72.6) + j * 0.05:.3f})")
a(f"tl.fromTo('#fn-logo-texto', {{ clipPath: 'inset(0% 100% 0% 24.2%)', filter: 'blur(6px)' }}, {{ clipPath: 'inset(0% 0% 0% 24.2%)', filter: 'blur(0px)', duration: 0.7, ease: 'power3.out' }}, {F(72.85)})")
a(f"tl.fromTo('#fn-logo-marca', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.22, ease: 'none' }}, {F(73.6)})")
a(f"tl.to(['#fn-gota', '.fn-pingo'], {{ opacity: 0, duration: 0.22, ease: 'none' }}, {F(73.6)})")
a(f"tl.fromTo('#fn-previa', {{ opacity: 0, filter: 'blur(8px)' }}, {{ opacity: 1, filter: 'blur(0px)', duration: 0.3, ease: 'power3.out' }}, {F(73.85)})")
a(f"tl.fromTo('#fn-credito-in', {{ opacity: 0 }}, {{ opacity: 1, duration: 0.5, ease: 'power2.out' }}, {F(75.0)})")

SVG = '''<svg viewBox="0 0 66 87" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
  <defs><radialGradient id="fn-luz" cx="36%" cy="58%" r="72%"><stop offset="0" stop-color="#FF6283"/><stop offset="0.55" stop-color="#F6264E"/><stop offset="1" stop-color="#C4173F"/></radialGradient></defs>
  <path d="M33 0 L7.2 32.5 A33 33 0 1 0 58.8 32.5 Z" fill="url(#fn-luz)"/>
  <path d="M56.4 55 A23.5 23.5 0 0 1 33.8 76.5" stroke="#FFFFFF" stroke-width="5.2" stroke-linecap="round" fill="none"/>
</svg>'''
pingos = ''.join(
    f'<div class="fn-pingo" id="fn-p{j}" style="left:{LOGO_X + px * S - D / 2:.1f}px;top:{LOGO_Y + py * S - D / 2:.1f}px;width:{D:.1f}px;height:{D:.1f}px;background:{cor}"></div>'
    for j, (cor, px, py) in enumerate(PINGOS)
)
satelites = ''.join(
    f'<div class="fn-sat" id="fn-sat{i}" style="left:{base_x - r / 2:.1f}px;top:{base_y - 5 - r / 2:.1f}px;width:{r}px;height:{r}px"></div>'
    for i, dx, dy, r in sats
)
final = f'''<template>
  <style>
    @font-face {{ font-family: 'Layne Montserrat'; src: url('assets/fonts/montserrat-latin-wght-normal.woff2') format('woff2'); font-weight: 100 900; }}
    @font-face {{ font-family: 'Layne Nunito'; src: url('assets/fonts/nunito-sans-latin-wght-normal.woff2') format('woff2'); font-weight: 200 1000; }}
    #root {{ position: absolute; inset: 0; overflow: hidden; }}
    #fn-papel-clip, #fn-papel {{ position: absolute; inset: 0; }}
    #fn-chao {{ position: absolute; inset: 0; background: #FEFEFE; }}
    #fn-l10 {{ position: absolute; left: 0; right: 0; top: 0; height: 1080px; display: flex; align-items: center; justify-content: center; }}
    #fn-l10-in {{ display: flex; flex-direction: column; align-items: center; font-family: 'Layne Montserrat', sans-serif; font-weight: 800; font-size: 84px; line-height: 1.1; letter-spacing: -0.03em; color: #3D3D3D; }}
    .fn-linha {{ display: block; white-space: nowrap; }}
    .fn-p {{ display: inline-block; }}
    #fn-logo-texto, #fn-logo-marca {{ position: absolute; left: {LOGO_X}px; top: {LOGO_Y}px; width: {662 * S:.1f}px; height: {362 * S:.1f}px; }}
    #fn-logo-marca {{ clip-path: inset(0% 75.8% 0% 0%); }}
    #fn-gota {{ position: absolute; left: {GOTA['x']:.2f}px; top: {GOTA['y']:.2f}px; width: {GOTA['w']:.2f}px; height: {GOTA['h']:.2f}px; transform-origin: 50% 57.5%; }}
    #fn-gota-forma {{ position: absolute; inset: 0; transform-origin: 50% 100%; }}
    .fn-pingo {{ position: absolute; border-radius: 50%; }}
    .fn-sat {{ position: absolute; border-radius: 50%; background: #F6264E; opacity: 0; }}
    #fn-onda {{ position: absolute; left: {base_x - 90:.1f}px; top: {base_y - 24:.1f}px; width: 180px; height: 48px; border-radius: 50%; border: 3px solid rgba(246,38,78,0.5); opacity: 0; }}
    #fn-previa {{ position: absolute; left: 0; right: 0; top: 700px; text-align: center; font-family: 'Layne Nunito', sans-serif; font-weight: 600; font-size: 34px; letter-spacing: 0.01em; color: #5F5F5F; }}
    #fn-barras {{ position: absolute; inset: 0; pointer-events: none; }}
    .fn-barra {{ position: absolute; left: 0; width: 1920px; height: 139px; background: #0B0B0B; }}
    #fn-barra-topo {{ top: 0; }}
    #fn-barra-base {{ top: 941px; }}
    #fn-credito {{ position: absolute; left: 0; right: 0; top: 941px; height: 139px; display: flex; align-items: center; justify-content: center; }}
    #fn-credito-in {{ font-family: 'Layne Nunito', sans-serif; font-weight: 600; font-size: 28px; color: #A9A9A9; letter-spacing: 0.01em; }}
  </style>
  <div id="root" data-composition-id="final" data-width="1920" data-height="1080">
    <div id="fn-papel-clip" class="clip" data-start="0" data-duration="8.2" data-layout-allow-overflow data-layout-allow-overlap>
      <div id="fn-papel">
        <div id="fn-chao"></div>
        <div id="fn-l10"><div id="fn-l10-in">{''.join(lin_html)}</div></div>
        <img id="fn-logo-texto" src="assets/img/logo-layne-alfa.png" alt="" />
        <img id="fn-logo-marca" src="assets/img/logo-layne-marca-alfa.png" alt="Layne Personalizados" />
        <div id="fn-onda"></div>
        {satelites}
        {pingos}
        <div id="fn-gota"><div id="fn-gota-forma">{SVG}</div></div>
        <div id="fn-previa">Prévia do sistema · novembro de 2026</div>
      </div>
    </div>
    <div id="fn-barras" class="clip" data-start="{F(72.0)}" data-duration="{round(8.2 - F(72.0), 4)}" data-layout-ignore>
      <div id="fn-barra-topo" class="fn-barra"></div>
      <div id="fn-barra-base" class="fn-barra"></div>
    </div>
    <div id="fn-credito" class="clip" data-start="{F(75.0)}" data-duration="{round(8.2 - F(75.0), 4)}" data-layout-allow-caption-zone>
      <div id="fn-credito-in">Música: “Inspiring Progress”, Soundrider/Dope · CC BY 3.0 (Jamendo)</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }})
    {chr(10).join('    ' + l for l in tf).strip()}
    window.__timelines['final'] = tl
  </script>
</template>
'''
Path('compositions/final.html').write_text(final, encoding='utf-8')
print('final.html ok', len(tf))
