import { createBrowserRouter, replace } from 'react-router-dom'
import { RotaProtegida, RotaSoVisitante } from '../features/auth/RotaProtegida'
import { TELAS_EM_CONSTRUCAO } from '../features/admin/navegacao'
import LayoutRaiz from './LayoutRaiz'
import { CarregandoGota } from '../components/ui/CarregandoGota'

export const router = createBrowserRouter([
  {
    path: '/admin/login',
    lazy: async () => {
      const modulo = await import('../pages/login/LoginPage')
      const LoginPage = modulo.default ?? modulo.LoginPage
      return {
        Component: () => (
          <RotaSoVisitante>
            <LoginPage />
          </RotaSoVisitante>
        ),
      }
    },
    HydrateFallback: () => <CarregandoGota texto="Carregando" />,
  },
  {
    // Painel da Layne: layout próprio, fora do carrinho da loja, e carregado
    // sob demanda para o código do painel não pesar no site do cliente.
    path: '/admin',
    lazy: async () => {
      const LayoutAdmin = (await import('../pages/admin/LayoutAdmin')).default
      return {
        Component: () => (
          <RotaProtegida>
            <LayoutAdmin />
          </RotaProtegida>
        ),
      }
    },
    HydrateFallback: () => <CarregandoGota texto="Carregando" />,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('../pages/admin/VisaoGeralPage')).default }),
      },
      {
        path: 'pedidos',
        lazy: async () => ({ Component: (await import('../pages/admin/PedidosPage')).default }),
      },
      {
        path: 'producao',
        lazy: async () => ({ Component: (await import('../pages/admin/FilaProducaoPage')).default }),
      },
      {
        path: 'produtos',
        lazy: async () => ({ Component: (await import('../pages/admin/ProdutosPage')).default }),
      },
      {
        path: 'clientes',
        lazy: async () => ({ Component: (await import('../pages/admin/ClientesPage')).default }),
      },
      {
        path: 'frete',
        lazy: async () => ({ Component: (await import('../pages/admin/FretePage')).default }),
      },
      {
        path: 'configuracoes',
        lazy: async () => ({ Component: (await import('../pages/admin/ConfiguracoesPage')).default }),
      },
      ...TELAS_EM_CONSTRUCAO.map((tela) => ({
        path: tela.caminho.replace('/admin/', ''),
        lazy: async () => {
          const { default: EmConstrucaoPage } = await import('../pages/admin/EmConstrucaoPage')
          return { element: <EmConstrucaoPage titulo={tela.rotulo} /> }
        },
      })),
    ],
  },
  {
    // Loja do cliente: cada página é baixada sob demanda, para o painel não carregar a loja.
    // O HydrateFallback fica no layout: na carga direta, o carrinho e o ScrollRestoration
    // só montam com a página pronta, e a rolagem salva volta para o lugar certo.
    element: <LayoutRaiz />,
    HydrateFallback: () => <CarregandoGota texto="Carregando" />,
    children: [
      // Redireciona no loader (e não com <Navigate>) para o carregamento aparecer já na raiz.
      { path: '/', loader: () => replace('/catalogo'), element: null },
      {
        path: '/catalogo',
        lazy: async () => ({ Component: (await import('../pages/catalogo/CatalogoPage')).default }),
      },
      {
        path: '/produto/:id',
        lazy: async () => ({ Component: (await import('../pages/produto/ProdutoPage')).default }),
      },
      {
        path: '/carrinho',
        lazy: async () => ({ Component: (await import('../pages/carrinho/CarrinhoPage')).default }),
      },
      {
        path: '/pedido/:token',
        lazy: async () => ({ Component: (await import('../pages/pedido/PedidoPage')).default }),
      },
      {
        path: '*',
        lazy: async () => ({ Component: (await import('../pages/NaoEncontradoPage')).default }),
      },
    ],
  },
])
