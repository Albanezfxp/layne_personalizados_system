/** Lado do alvo em que o balão prefere aparecer. */
export type LadoBalao = 'baixo' | 'cima' | 'esquerda' | 'direita'

export interface PassoTour {
  /** Valor do atributo `data-tour` do elemento real. */
  id: string
  titulo: string
  texto: string
  /** Texto usado quando o elemento não está na tela (ex.: nada selecionado). */
  textoSemAlvo?: string
  posicao?: LadoBalao
}

/** Passos do tour da personalização. Para editar, basta mexer neste array. */
export const PASSOS_TOUR: readonly PassoTour[] = [
  {
    id: 'previa-3d',
    titulo: 'Prévia da caneca',
    texto:
      'Arraste para girar a caneca (ou use as setas do teclado). É uma prévia aproximada: a arte acompanha a curva da caneca.',
    posicao: 'direita',
  },
  {
    id: 'abas-lado',
    titulo: 'Frente, Verso ou 360°',
    texto: 'Alterne aqui o lado que você quer ver e editar.',
    textoSemAlvo: 'Esta peça é plana: a prévia já mostra a arte inteira.',
    posicao: 'baixo',
  },
  {
    id: 'cores-produto',
    titulo: 'Cor da caneca',
    texto: 'Escolha a cor do produto. Se quiser mais opções, tem mais cores no menu.',
    posicao: 'baixo',
  },
  {
    id: 'seletor-fluxo',
    titulo: 'Fácil ou livre',
    texto:
      'No modo Fácil você escolhe um estilo pronto e só preenche nome, frase e foto. No Livre (este aqui) você monta tudo do seu jeito. A arte feita no Fácil continua aqui para ajustes finos.',
    posicao: 'esquerda',
  },
  {
    id: 'modo-impressao',
    titulo: 'Onde imprimir',
    texto:
      'Escolha onde a arte será impressa. As opções mudam conforme o produto.',
    textoSemAlvo: 'Este produto tem um único lado para imprimir.',
    posicao: 'esquerda',
  },
  {
    id: 'elementos',
    titulo: 'Seus textos e imagens',
    texto:
      'Aqui ficam todos os elementos da arte, sem limite. A ordem da lista define quem fica por cima. Clique em um para editar.',
    posicao: 'esquerda',
  },
  {
    id: 'adicionar-elemento',
    titulo: 'Adicionar texto ou imagem',
    texto:
      'Use + Texto ou + Imagem. Eles entram no lado que a prévia está mostrando. Imagens PNG ou JPG, até 10 MB; quanto maior a imagem, mais nítida a impressão.',
    posicao: 'esquerda',
  },
  {
    id: 'editor-elemento',
    titulo: 'Editar o elemento',
    texto:
      'Este é um exemplo, com o texto “Layne”. Aqui você muda o texto, a fonte, a cor e o lado, ajusta a posição com as linhas guia X e Y, centraliza, define a ordem (quem fica por cima), aumenta até 100% da área e gira. Cada controle tem o botão Redefinir.',
    textoSemAlvo:
      'Ao selecionar um elemento, aparece aqui o editor: texto, fonte, cor, lado, posição com linhas guia X/Y, centralizar, tamanho até 100% da área, rotação e botão de redefinir. Também dá para trazer para frente ou enviar para trás.',
    posicao: 'esquerda',
  },
  {
    id: 'fundo-produto',
    titulo: 'Fundo da arte',
    texto: 'Escolha uma cor ou uma imagem de fundo. Ele é aplicado na área de impressão da caneca.',
    posicao: 'esquerda',
  },
  {
    id: 'compra',
    titulo: 'Quantidade e carrinho',
    texto: 'Defina a quantidade e toque em Adicionar ao carrinho. O total aparece no botão.',
    posicao: 'cima',
  },
]
