# SPEC — Layne · Prévia do sistema (novembro de 2026)

GOAL: a Layne termina o filme entendendo que o pedido de personalizado agora nasce e termina no site
(o cliente cria a arte sozinho e o pedido chega pronto para produzir), e sabendo o que ainda falta.

OUTPUT: HyperFrames 0.9.79, 1920×1080, 30 fps, H.264 + AAC.

TIME: 77,6 s × 30 = 2328 quadros. Trilha "Inspiring Progress" (128 bpm, batida 0,46875 s, fase 0,445 s).
Degraus da música: 7,476 s (impacto da gota), 14,976 s (o celular aparece), 74,976 s (fim da música, logo já pousada).

LOOK: papel #FEFEFE liso (abertura e final), estúdio branco #FFFFFF uniforme (loja),
cinza-claro #F4F4F5→#DCDCDF (painel), grafite #343434→#262626 (o jeito antigo).
Tinta: grafite #3D3D3D; um acento rosa-tinta #F4274F por frase no máximo (site, jeito, etapa, painel).
Pingos CMYK só como na logo. Display: Montserrat 800, 84–112 px, tracking −0,025 a −0,03 em.
Apoio: Nunito Sans 600, 28–34 px. Faixas de cinema 2,39:1 (139 px) na abertura e no fechamento.
Grão de filme 5,5 % em overlay, passo a passo. Sombras: celular 0 50 90 −30 rgba(0,0,0,.45).

OBJECTS: celular genérico desenhado em código (sem marca, câmera furo, botões laterais, vidro 10 %);
monitor genérico com pé; a gota da logo (vetor só enquanto se move; parada, é sempre o PNG oficial, com alpha real gerado por gerar_logo_alfa.py);
a caneca real do editor 3D (stop-motion DPR 3); as telas reais do site (screencast 390×844 e 1440×900).

MOTION: chegadas expo.out / power3.out; câmera power2.inOut / power3.inOut; saídas power3.in;
mola só no pouso da gota (elastic.out(1, 0.5)). Frases: palavra a palavra com desfoque 8 px (0,15 s,
75 ms entre palavras), cinza→tinta, ou linha inteira com desfoque 10 px (0,2 s); saída desfoque 0,2 s.

SHOTS:
- 0–5,9 conversa vira enxurrada (21 bolhas, "Mel e Bento" no meio) → "Cada caneca, uma conversa."
- 5,7–7,476 a gota cai em câmera lenta; 7,476 impacto: íris de papel, câmera 2,6× → 1×, pingos CMYK.
- 8,55–10,9 a logo oficial se monta e segura parada.
- 11,0–13,9 a gota sobe ao centro: "Agora o pedido nasce no site." (acento em site)
- 13,98–15,6 mergulho: a gota cobre a tela e pousa na gota do cabeçalho do site, no celular.
- 15–22 catálogo real; "Seu cliente escolhe a peça."; toque em Personalizar.
- 22–25,8 produto, estilo "Foto e nome" (1,6×).
- 25,8–32,4 a caneca grande entra e acompanha o celular quadro a quadro: foto e "Mel e Bento".
- 32,4–39,4 a caneca assume: gira com o dedo; cores rosa, azul, preto, branco; "Do seu jeito."
- 39,5–42,8 volta o celular: "Aprovação de arte, se quiser." (toque na opção real)
- 42,8–54,9 sacola → finalizar (fio de tinta) → dados (2,4×) → retirada + Pix (1,7×) → "Pedido #1060 realizado!" (close no quadro 2×); "Sem precisar chamar no WhatsApp."
- 54,9–61,5 acompanhamento: recebido → em produção → pronto (match cut nos quadros 2×); "E acompanha cada etapa."
- 61,3–69,9 chicote para o painel /admin: "Do seu lado, tudo num painel."; a câmera chega na fila de produção e no leque de aprovações.
- 69,4–72 íris de papel: "Próximo passo: Mercado Pago e o painel completo."
- 72–77,6 a gota cai de novo e monta a logo; "Prévia do sistema · novembro de 2026"; crédito da música na faixa.

BANNED: vazio escuro com coisinhas flutuando; glow, partículas decorativas, lens flare; gradiente roxo/azul;
papel creme com serifa e rótulos mono; tudo entrando com fade + slide; frase que se mexe depois de pousar;
três cards em fila; logo no canto; emoji; "Apresentando…"; webm borrado; UI inventada; marca de celular;
cross-fade entre mundos; qualquer requisição chegando ao backend durante a captura.

QA: 0,5 (bolhas, quadro de capa), 4,9 (frase 1 legível), 7,62 (impacto), 9,8 (logo parada), 12,6 (frase 2),
15,6 (pouso na gota do cabeçalho), 27,6 e 31,2 (foto/nome iguais no celular e na caneca), 37,2 (cor + frase),
54,6 (pedido realizado nítido), 58 e 60,8 (etapas), 67,4 (fila + aprovações), 70,8 (próximo passo), 75,6 (logo + prévia + crédito).
