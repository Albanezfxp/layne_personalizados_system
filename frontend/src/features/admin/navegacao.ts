import type { NomeIconeAdmin } from './components/IconeAdmin'
import type { ContadoresMenu } from './tipos'

export interface ItemMenu {
  rotulo: string
  caminho: string
  icone: NomeIconeAdmin
  contador?: keyof ContadoresMenu
}

export interface GrupoMenu {
  titulo: string
  itens: ItemMenu[]
}

/** Menu do painel. Cada item vira uma rota em /admin (as telas ainda não feitas mostram "em construção"). */
export const MENU_ADMIN: GrupoMenu[] = [
  {
    titulo: 'Operação',
    itens: [
      { rotulo: 'Visão geral', caminho: '/admin', icone: 'dash' },
      { rotulo: 'Pedidos', caminho: '/admin/pedidos', icone: 'pedidos' },
      { rotulo: 'Fila de produção', caminho: '/admin/producao', icone: 'producao', contador: 'producao' },
    ],
  },
  {
    titulo: 'Catálogo',
    itens: [
      { rotulo: 'Produtos', caminho: '/admin/produtos', icone: 'produtos' },
      { rotulo: 'Estoque', caminho: '/admin/estoque', icone: 'estoque', contador: 'estoque' },
      { rotulo: 'Templates do editor', caminho: '/admin/templates', icone: 'templates' },
    ],
  },
  {
    titulo: 'Pessoas',
    itens: [{ rotulo: 'Clientes', caminho: '/admin/clientes', icone: 'clientes' }],
  },
  {
    titulo: 'Sistema',
    itens: [
      { rotulo: 'Frete e retirada', caminho: '/admin/frete', icone: 'frete' },
      { rotulo: 'Pagamentos', caminho: '/admin/pagamentos', icone: 'pagamentos' },
      { rotulo: 'E-mails automáticos', caminho: '/admin/emails', icone: 'emails' },
      { rotulo: 'Configurações', caminho: '/admin/configuracoes', icone: 'config' },
    ],
  },
]

/** Telas do menu que já existem; as demais mostram "em construção". */
const TELAS_PRONTAS = ['/admin', '/admin/pedidos', '/admin/producao', '/admin/produtos']

/** Itens que ainda não têm tela própria. */
export const TELAS_EM_CONSTRUCAO = MENU_ADMIN.flatMap((g) => g.itens).filter((i) => !TELAS_PRONTAS.includes(i.caminho))
