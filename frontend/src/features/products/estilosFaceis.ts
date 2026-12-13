import { escalaCheia, larguraLado, tamanhoElemento, type ElementoArte, type Faixa, type Lado } from './personalizacao'
import type { ImagemPrevia } from './usePersonalizacaoRapida'

/*
 * Modo fácil (proposta S4 do Paper): a pessoa escolhe um layout pronto e só preenche os espaços.
 * Cada estilo vira elementos de um lado da peça (frente, verso ou a volta inteira), que a prévia
 * 3D, o carrinho e a arte em alta resolução desenham do mesmo jeito.
 */

export type EstiloId = 'nome' | 'foto' | 'foto-nome' | 'foto-fundo'
export type Espaco = 'foto' | 'nome' | 'frase'

export interface Estilo {
  id: EstiloId
  nome: string
  apoio: string
  /** Espaços que a pessoa preenche no passo 2, nesta ordem. */
  espacos: Espaco[]
}

export const ESTILOS: Estilo[] = [
  { id: 'nome', nome: 'Só o nome', apoio: 'Letras grandes', espacos: ['nome', 'frase'] },
  { id: 'foto', nome: 'Foto grande', apoio: 'Sem texto', espacos: ['foto'] },
  { id: 'foto-nome', nome: 'Foto e nome', apoio: 'O mais escolhido', espacos: ['foto', 'nome', 'frase'] },
  { id: 'foto-fundo', nome: 'Foto de fundo', apoio: 'Nome por cima', espacos: ['foto', 'nome', 'frase'] },
]

export const ESTILO_PADRAO: EstiloId = 'foto-nome'

export function estiloDe(id: EstiloId): Estilo {
  return ESTILOS.find((e) => e.id === id) ?? ESTILOS[0]
}

/** O que a pessoa preenche em cada lado. */
export interface Conteudo {
  nome: string
  frase: string
  foto: ImagemPrevia | null
}

export const CONTEUDO_VAZIO: Conteudo = { nome: '', frase: '', foto: null }

export interface Letras {
  /** `null` = cor automática: branca sobre foto de fundo ou produto escuro, grafite nos demais. */
  corLetras: string | null
  /** O produto é escuro (ex.: caneca preta): as letras automáticas ficam brancas. */
  produtoEscuro: boolean
}

export function corLetrasDe(estilo: EstiloId, conteudo: Conteudo, { corLetras, produtoEscuro }: Letras): string {
  if (corLetras) return corLetras
  const sobreFoto = estilo === 'foto-fundo' && conteudo.foto !== null
  return sobreFoto || produtoEscuro ? '#FFFFFF' : '#262626'
}

/** Cor escura o bastante para pedir letras claras (luminância relativa abaixo de 0,3). */
export function corEscura(hex: string): boolean {
  const m = hex.match(/^#?([0-9a-f]{6})$/i)
  if (!m) return false
  const canal = (i: number) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4) < 0.3
}

/** O espaço está preenchido (texto não vazio ou foto enviada). */
export function preenchido(conteudo: Conteudo, espaco: Espaco): boolean {
  if (espaco === 'foto') return conteudo.foto !== null
  return conteudo[espaco].trim() !== ''
}

/**
 * Monta a arte de um lado com o que a pessoa preencheu. Espaços vazios somem e o que sobra se
 * reorganiza (ex.: "Foto e nome" sem foto centraliza o nome). Tamanhos acima do que cabe são
 * reduzidos (o nome comprido encolhe até caber na largura). O primeiro elemento fica por baixo.
 */
export function montarArte(estilo: EstiloId, conteudo: Conteudo, letras: Letras, lado: Lado, faixa: Faixa): ElementoArte[] {
  const cor = corLetrasDe(estilo, conteudo, letras)
  const nome = conteudo.nome.trim()
  const frase = conteudo.frase.trim()
  const foto = conteudo.foto
  const elementos: ElementoArte[] = []

  function adicionar(el: ElementoArte) {
    elementos.push({ ...el, escala: Math.min(el.escala, escalaCheia(el, faixa)) })
  }
  function texto(campo: 'nome' | 'frase', y: number, escala: number, fonte: 'montserrat' | 'nunito') {
    adicionar({ id: `${lado}-${campo}`, tipo: 'texto', lado, x: 0.5, y, escala, rotacao: 0, texto: conteudo[campo].trim(), fonte, cor })
  }
  function imagem(y: number, escala: number) {
    if (foto) adicionar({ id: `${lado}-foto`, tipo: 'imagem', lado, x: 0.5, y, escala, rotacao: 0, imagem: foto })
  }
  // Escala acima do teto: é reduzida para "cobrir a área inteira".
  const COBRIR = 99

  switch (estilo) {
    case 'nome': {
      if (nome) texto('nome', frase ? 0.44 : 0.5, 1.6, 'montserrat')
      if (frase) texto('frase', nome ? 0.68 : 0.5, nome ? 0.55 : 0.9, 'nunito')
      break
    }
    case 'foto': {
      imagem(0.5, COBRIR)
      break
    }
    case 'foto-nome': {
      const temTexto = nome !== '' || frase !== ''
      if (foto) {
        // A foto ocupa a metade de cima; se for muito larga, encolhe para caber com folga nas laterais.
        const base = tamanhoElemento({ tipo: 'imagem', id: '', lado, x: 0, y: 0, escala: 1, rotacao: 0, imagem: foto }, faixa.area.h)
        imagem(temTexto ? 0.37 : 0.5, Math.min(temTexto ? 1.15 : 1.9, (larguraLado(faixa, lado) * 0.9) / base.w))
      }
      if (nome) texto('nome', foto ? 0.78 : frase ? 0.45 : 0.5, foto ? 0.75 : 1.2, 'montserrat')
      if (frase) texto('frase', foto ? (nome ? 0.91 : 0.8) : nome ? 0.64 : 0.5, foto ? 0.4 : 0.55, 'nunito')
      break
    }
    case 'foto-fundo': {
      imagem(0.5, COBRIR)
      if (nome) texto('nome', frase ? 0.76 : 0.82, 0.85, 'montserrat')
      if (frase) texto('frase', nome ? 0.89 : 0.85, 0.45, 'nunito')
      break
    }
  }
  return elementos
}
