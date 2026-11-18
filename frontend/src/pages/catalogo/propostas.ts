export type IdProposta = 'v1' | 'v2' | 'v3' | 'v4' | 'v5'

export interface Proposta {
  id: IdProposta
  numero: number
  nome: string
  rota: string
  resumo: string
}

export const PROPOSTAS: Proposta[] = [
  {
    id: 'v1',
    numero: 1,
    nome: 'Vitrine',
    rota: '/catalogo/v1',
    resumo: 'Loja tech: título gigante com busca em destaque, categorias na lateral, grade de 4 colunas e paginação.',
  },
  {
    id: 'v2',
    numero: 2,
    nome: 'Filtros',
    rota: '/catalogo/v2',
    resumo: 'Banner de campanha, chips de categoria, filtros de cor e preço na lateral (folha no celular) e cores trocáveis no card.',
  },
  {
    id: 'v3',
    numero: 3,
    nome: 'Sacola',
    rota: '/catalogo/v3',
    resumo: 'Galeria calma: filtros em acordeão, 3 colunas de cards cinza, Personalizar sobre a foto e sacola circular.',
  },
  {
    id: 'v4',
    numero: 4,
    nome: 'Tipográfica',
    rota: '/catalogo/v4',
    resumo: 'Minimalista: Montserrat grande, grade de linhas finas e ações em texto. Aguenta um catálogo grande.',
  },
  {
    id: 'v5',
    numero: 5,
    nome: 'Ateliê',
    rota: '/catalogo/v5',
    resumo: 'Proposta própria: escreva um nome e veja a prévia em todos os produtos. Personalizar é o botão principal.',
  },
]
