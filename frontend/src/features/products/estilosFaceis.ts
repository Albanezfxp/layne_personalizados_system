import { tamanhoElemento, type Faixa, type Fundo } from './personalizacao'
import type { NovoElemento } from './usePersonalizacao'
import type { ImagemPrevia } from './usePersonalizacaoRapida'

/*
 * Modo fácil (proposta S4 do Paper): a pessoa escolhe um layout pronto e só preenche os espaços.
 * Cada estilo vira elementos comuns da personalização (frente do produto), então a prévia 3D, o
 * carrinho e, mais adiante, a arte em alta resolução funcionam igual ao modo livre.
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

export interface DadosFacil {
  estilo: EstiloId
  nome: string
  frase: string
  foto: ImagemPrevia | null
  /** `null` = cor automática: branca sobre foto de fundo ou produto escuro, grafite nos demais. */
  corLetras: string | null
  /** O produto é escuro (ex.: caneca preta): as letras automáticas ficam brancas. */
  produtoEscuro: boolean
}

export function corLetrasDe(dados: DadosFacil): string {
  if (dados.corLetras) return dados.corLetras
  const sobreFoto = dados.estilo === 'foto-fundo' && dados.foto !== null
  return sobreFoto || dados.produtoEscuro ? '#FFFFFF' : '#262626'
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
export function preenchido(dados: DadosFacil, espaco: Espaco): boolean {
  if (espaco === 'foto') return dados.foto !== null
  return dados[espaco].trim() !== ''
}

function texto(conteudo: string, y: number, escala: number, cor: string, fonte: 'montserrat' | 'nunito'): NovoElemento {
  return { tipo: 'texto', lado: 'frente', x: 0.5, y, escala, rotacao: 0, texto: conteudo.trim(), fonte, cor }
}

/**
 * Monta a arte do estilo com o que a pessoa preencheu. Espaços vazios somem e o que sobra
 * se reorganiza (ex.: "Foto e nome" sem foto centraliza o nome). Tamanhos acima do que cabe
 * são reduzidos pelo hook (o nome comprido encolhe até caber na largura).
 */
export function montarArte(dados: DadosFacil, faixa: Faixa): { elementos: NovoElemento[]; fundo: Fundo | null } {
  const cor = corLetrasDe(dados)
  const nome = dados.nome.trim()
  const frase = dados.frase.trim()
  const foto = dados.foto
  const elementos: NovoElemento[] = []
  let fundo: Fundo | null = null

  switch (dados.estilo) {
    case 'nome': {
      if (nome) elementos.push(texto(nome, frase ? 0.44 : 0.5, 1.6, cor, 'montserrat'))
      if (frase) elementos.push(texto(frase, nome ? 0.68 : 0.5, nome ? 0.55 : 0.9, cor, 'nunito'))
      break
    }
    case 'foto': {
      // Escala acima do teto: o hook reduz para "cobrir a área inteira".
      if (foto) elementos.push({ tipo: 'imagem', lado: 'frente', x: 0.5, y: 0.5, escala: 99, rotacao: 0, imagem: foto })
      break
    }
    case 'foto-nome': {
      const temTexto = nome !== '' || frase !== ''
      if (foto) {
        // A foto ocupa a metade de cima; se for muito larga, encolhe para caber com folga nas laterais.
        const base = tamanhoElemento({ tipo: 'imagem', id: '', lado: 'frente', x: 0, y: 0, escala: 1, rotacao: 0, imagem: foto }, faixa.area.h)
        const escala = Math.min(temTexto ? 1.15 : 1.9, (faixa.area.w * 0.9) / base.w)
        elementos.push({ tipo: 'imagem', lado: 'frente', x: 0.5, y: temTexto ? 0.37 : 0.5, escala, rotacao: 0, imagem: foto })
      }
      const yNome = foto ? 0.78 : frase ? 0.45 : 0.5
      if (nome) elementos.push(texto(nome, yNome, foto ? 0.75 : 1.2, cor, 'montserrat'))
      if (frase) elementos.push(texto(frase, foto ? (nome ? 0.91 : 0.8) : nome ? 0.64 : 0.5, foto ? 0.4 : 0.55, cor, 'nunito'))
      break
    }
    case 'foto-fundo': {
      if (foto) fundo = { tipo: 'imagem', imagem: foto }
      if (nome) elementos.push(texto(nome, frase ? 0.76 : 0.82, 0.85, cor, 'montserrat'))
      if (frase) elementos.push(texto(frase, nome ? 0.89 : 0.85, 0.45, cor, 'nunito'))
      break
    }
  }
  return { elementos, fundo }
}
