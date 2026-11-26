"""Remonta o stop-motion da caneca (quadros DPR 3) no tempo do filme, sincronizado com o celular.

O passe "caneca" gera quadros por estado (foto, cada letra, cada passo do giro, cada cor).
Aqui cada quadro recebe a duração que o faz coincidir com o que o celular mostra no mesmo
instante do filme: a foto entra quando o chip aparece no celular, cada letra quando ela
aparece no campo Nome (tempos medidos no screencast).

Uso: python montar_caneca_sinc.py <pasta-dos-quadros-do-passe-caneca> <saida.mp4>
"""
import json
import os
import subprocess
import sys

pasta = sys.argv[1]
saida = sys.argv[2]
ffmpeg = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules', '.video-bin', 'ffmpeg.exe')
seq = json.load(open(os.path.join(pasta, 'sequencia.json'), encoding='utf-8'))['sequencia']

# Tempos do filme (s). Celular P3: vídeo 15.95–22.55 entra no filme em 25.8385 (velocidade 1).
INICIO = 25.8385
FOTO = 27.30  # chip "mel-e-bento.jpg" aparece no celular em 17.386 → 27.28 no filme
LETRAS_VIDEO = [20.153, 20.536, 20.703, 20.870, 21.019, 21.187, 21.37, 21.553, 21.703, 21.886, 22.07]
LETRAS = [t - 15.95 + INICIO for t in LETRAS_VIDEO]
GIRA = 32.70
FIM = 40.10

por_rotulo = {}
for q in seq:
    por_rotulo.setdefault(q['rotulo'].split(':')[0], []).append(q)

itens = []  # (arquivo, inicio_no_filme)
itens.append((por_rotulo['vazia'][0]['arquivo'], INICIO))
for i, q in enumerate(por_rotulo['foto']):
    itens.append((q['arquivo'], FOTO + i / 15))
itens.append((por_rotulo['foto-ok'][0]['arquivo'], FOTO + len(por_rotulo['foto']) / 15))
for q, t in zip(por_rotulo['letra'], LETRAS):
    itens.append((q['arquivo'], t))
itens.append((por_rotulo['nome-ok'][0]['arquivo'], LETRAS[-1] + 0.19))
t = GIRA
for q in por_rotulo['gira']:
    itens.append((q['arquivo'], t))
    t += 1 / 30
itens.append((por_rotulo['gira-ok'][0]['arquivo'], t))
t += 0.45
for q in por_rotulo['volta'][1::2]:  # volta em 2x
    itens.append((q['arquivo'], t))
    t += 1 / 30
itens.append((por_rotulo['volta-ok'][0]['arquivo'], t))
t += 0.25
for cor in ['Rosa', 'Azul', 'Preto', 'Branco']:
    for q in [x for x in seq if x['rotulo'] == f'cor:{cor}']:
        itens.append((q['arquivo'], t))
        t += 1 / 30
    itens.append(([x for x in seq if x['rotulo'] == f'cor-ok:{cor}'][0]['arquivo'], t))
    t += 0.7

linhas = ['ffconcat version 1.0']
marcas = []
for k, (arq, ini) in enumerate(itens):
    fim = itens[k + 1][1] if k + 1 < len(itens) else FIM
    linhas += [f"file 'frames/{arq}'", f'duration {max(1 / 30, fim - ini):.4f}']
    marcas.append({'arquivo': arq, 'filme': round(ini, 3)})
linhas.append(f"file 'frames/{itens[-1][0]}'")
lista = os.path.join(pasta, 'lista-sinc.ffconcat')
open(lista, 'w').write('\n'.join(linhas))
subprocess.run([ffmpeg, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista,
                # brancos levemente erguidos: o fundo da página decodifica como 253 e precisa sumir no chão 255
                '-vf', "fps=30,crop=1170:1200:0:0,format=yuv420p,lutyuv=y='min(255,val+6*clip((val-200)/35,0,1))'",
                '-threads', '2', '-c:v', 'libx264', '-preset', 'slow',
                '-crf', '10', '-g', '15', '-movflags', '+faststart', saida], cwd=pasta, check=True)
json.dump({'inicio_no_filme': INICIO, 'fim_no_filme': FIM, 'cores_no_filme': round(t, 3), 'quadros': marcas},
          open(saida.replace('.mp4', '.json'), 'w', encoding='utf-8'), indent=1)
print('ok', saida, 'duração', round(FIM - INICIO, 3), 's')
