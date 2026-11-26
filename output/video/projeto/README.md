# Filme "Layne · Prévia do sistema": como regravar e re-renderizar

Tudo roda local. Nada é instalado no sistema: o ffmpeg e o ffprobe ficam em
`captura/node_modules/.video-bin` e o `./hf.sh` passa esses caminhos para o HyperFrames, com a
telemetria desligada.

## 1. Captura das telas (quando o site mudar)

Pré-requisito: o front rodando em http://localhost:5173 (`npm run dev` em `frontend/`).
O backend não é necessário: o script responde todo `/api/**` com dados falsos e aborta qualquer
requisição para a porta 3000. Nada chega ao banco e nenhum e-mail é disparado.

```bash
cd output/video/projeto/captura
npm install                      # playwright-core 1.64.1, ffmpeg-static, ffprobe-static, gsap
mkdir -p node_modules/.video-bin && cp node_modules/ffmpeg-static/ffmpeg.exe node_modules/.video-bin/ \
  && cp "$(node -e "console.log(require('ffprobe-static').path)")" node_modules/.video-bin/
export CAPTURA_FOTO="$(pwd -W)/mel-e-bento.jpg" CAPTURA_TEMP=/algum/temp
node capturar.mjs celular --seco # só confere o fluxo (gera prints em output/playwright/video-capturas)
node capturar.mjs celular        # screencast 390x844  → output/playwright/video-capturas/celular.mp4
node capturar.mjs caneca         # stop-motion DPR 3   → caneca.mp4 + quadros no CAPTURA_TEMP
node capturar.mjs painel         # screencast 1440x900 → painel.mp4
python montar_caneca_sinc.py "$CAPTURA_TEMP/caneca" "$(pwd -W)/../assets/video/caneca-sinc.mp4"
cp ../../../playwright/video-capturas/{celular,painel}.mp4 ../assets/video/
```

O navegador usado é o Chromium já baixado pelo Playwright
(`~/AppData/Local/ms-playwright/chromium-1248`). Se a página mudar, confira os tempos:
`capturar.mjs` grava `*.marcas.json` com cada toque. Atualize então os trechos e toques em
`gerar_loja.py`, e os tempos das letras em `montar_caneca_sinc.py`
(`LETRAS_VIDEO`, medidos no screencast).

Os quadros 2x usados nos closes (`assets/img/cel-*.png`) são os prints de conferência do modo `--seco`.

## 2. Composição

Os HTML das cenas são gerados pelos scripts. Os tempos ficam lá, em segundos do filme:

```bash
cd output/video/projeto
python gerar_logo_alfa.py          # logo com transparência real (a partir de assets/img/logo-layne.png)
python gerar_abertura.py && python gerar_loja.py && python gerar_painel_final.py
./hf.sh check                      # lint + runtime + layout + contraste + áudio
./hf.sh snapshot --at 7.6,27.6,54.6,75.6
./hf.sh preview                    # Studio no navegador, para ajustar à mão
```

## 3. Render e entrega

```bash
./hf.sh render --quality delivery --fps 30 --workers 2 --output "$(cygpath -w "$(pwd)/../render-bruto.mp4")"
```

Depois: `./entregar.sh` normaliza o áudio para -14 LUFS / -1,5 dBTP (o vídeo é copiado sem
reencode), gera a versão de até 16 MB para o WhatsApp (2 passadas, ~1400 kb/s) e o pôster
(quadro de 37,3 s), tudo com o ffmpeg local.

## Arquivos

- `index.html`: raiz (cenas, trilha, efeitos, grão).
- `compositions/abertura.html`, `loja.html`, `painel.html` e `final.html` (gerados pelos scripts).
- `SPEC.md`: o roteiro técnico (tempos, look, movimentos, o que é proibido).
- `REVIEW.md`: a revisão de diretor e as notas finais.
- `assets/`: vídeos capturados, quadros 2x, logo, fontes, trilha e efeitos (créditos em `../CREDITOS.md`).
