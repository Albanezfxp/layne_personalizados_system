# REVIEW: passada de diretor (novembro de 2026)

## Decisões criativas

- **Enredo escolhido: "o mesmo pedido, do jeito antigo e do novo".** O pedido "Mel e Bento" (caneca com
  a foto de dois filhotes) começa como enxurrada de mensagens e termina feito no site, sozinho.
  Os mesmos nomes atravessam o filme: na conversa, no campo Nome do celular e na caneca.
- Outros dois enredos considerados e não feitos:
  1. "Um plano-sequência dentro da tinta": a câmera nunca corta e atravessa a gota até cada tela.
  2. "Antes e depois em tela dividida": a conversa de um lado e o site do outro, até sobrar só o site.
- **Conceito "A Gota de Tinta"** (DESIGN.md): a gota da logo cai no papel e se monta na logo oficial.
  Depois mergulha na câmera e pousa exatamente na gota do cabeçalho do site, dentro do celular.
  Ela volta a cair para fechar o filme.
- **Celular como herói** (o cliente compra pelo celular) e a caneca do editor 3D em close nítido
  (stop-motion DPR 3), sincronizada letra a letra com o que o cliente digita.
- Frases curtas em português simples. Três delas são o texto do próprio site:
  "Do seu jeito.", "Aprovação de arte, se quiser." e "A prévia muda na hora." (esta aparece na tela).

## O que foi medido e o que só foi olhado

- `hyperframes check`: 0 erros (lint, runtime, layout, contraste, áudio). Avisos mantidos de propósito:
  `nested_media_start_basis_ambiguous` (os tempos são locais, como deve ser) e `first_frame_empty`
  (o quadro 0 tem as bolhas da conversa, não está vazio).
- Quadros revistos em quatro rodadas de snapshot (31 + 12 + 12 + 1 instantes), incluindo todas as transições.
- Corrigidos na revisão:
  - a gota escondida pela faixa de cinema durante a queda;
  - retângulo claro atrás da caneca (o branco do vídeo decodificava como 253; levantado no encode);
  - close no "Pedido realizado" cortando o texto (agora a câmera se aproxima do celular inteiro, sobre o quadro 2x);
  - monitor descentralizado no avanço da câmera;
  - caneca e celular se cruzando na troca.
- Áudio: loudness e pico medidos no arquivo final com o ffmpeg (ebur128) e normalizados.
  **O som foi medido, não ouvido.** Vale uma escuta antes de enviar.

## O plano mais fraco

- A sequência do checkout (42,8–54,9 s) usa cortes secos dentro da tela do celular e trechos acelerados
  (2,4× nos dados, 1,7× na entrega). Funciona como resumo, mas é o trecho mais "gravação de tela" do filme.
  Com mais tempo, eu isolaria o fio de tinta do checkout num close 2x.

## Entrega (medida no arquivo final)

- `layne-previa-sistema.mp4`: 1920×1080, 30 fps, H.264 + AAC 48 kHz estéreo, 77,6 s, 20,0 MB.
  Áudio: −14,0 LUFS integrado, LRA 2,2 LU, pico verdadeiro −3,6 dBFS (o render já baixou 2,1 dB por pico).
- `layne-previa-sistema-whatsapp.mp4`: mesma imagem a ~1,36 Mb/s + AAC 128 kb/s, 14,6 MB.
- `poster.png`: quadro de 37,3 s (caneca azul com "Mel e Bento" e "Do seu jeito.").
- 30 quadros decodificados do master conferidos; render de 7 min com 2 workers (máquina com pouca RAM livre).

## Correção pós-entrega: retângulo atrás da logo (abertura e cartela final)

- Causa: o PNG da logo do site é RGBA com alpha 255 em tudo e tem fundo não uniforme: ruído,
  blocos de compressão perto das letras e uma coluna cinza (233,236,239) na borda direita.
  O `multiply` escondia o branco puro, mas não a faixa nem os fantasmas.
- Correção: `gerar_logo_alfa.py` gera `assets/img/logo-layne-alfa.png` e `logo-layne-marca-alfa.png`
  com transparência real ("color to alpha" contra o branco). O núcleo de tinta fica opaco com a
  cor original, idêntica pixel a pixel; o antialias é despremultiplicado na cor sólida mais
  próxima; só sobrevive um anel de 2,5 px e alpha < 0,12 vira 0. O `multiply` saiu da logo.
  O arquivo do frontend não foi tocado.
- Mesma família de problema: o vídeo da caneca tem fundo branco opaco e passava sobre a vinheta
  cinza da loja na entrada e na saída. O chão da loja agora é #FFFFFF uniforme.
  `papel.png` e `logo-layne-marca.png` (opacos, sem uso) foram removidos.
- Medido em resolução cheia: fundo em volta da logo = 254 em todos os pixels fora da tinta,
  em 9,9 s e em 75,5 s.
