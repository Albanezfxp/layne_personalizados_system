import { Navigate, createBrowserRouter } from 'react-router-dom'
import CarrinhoPage from '../pages/carrinho/CarrinhoPage'
import CatalogoIndexPage from '../pages/catalogo/CatalogoIndexPage'
import CatalogoPage from '../pages/catalogo/CatalogoPage'
import CatalogoV1Page from '../pages/catalogo/v1/CatalogoV1Page'
import CatalogoV2Page from '../pages/catalogo/v2/CatalogoV2Page'
import CatalogoV3Page from '../pages/catalogo/v3/CatalogoV3Page'
import CatalogoV4Page from '../pages/catalogo/v4/CatalogoV4Page'
import CatalogoV5Page from '../pages/catalogo/v5/CatalogoV5Page'
import { RotaProtegida, RotaSoVisitante } from '../features/auth/RotaProtegida'
import { TELAS_EM_CONSTRUCAO } from '../features/admin/navegacao'
import NaoEncontradoPage from '../pages/NaoEncontradoPage'
import PedidoPage from '../pages/pedido/PedidoPage'
import ProdutoPage from '../pages/produto/ProdutoPage'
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
    element: <LayoutRaiz />,
    children: [
      { path: '/', element: <Navigate to="/catalogo" replace /> },
      { path: '/catalogo', element: <CatalogoPage /> },
      { path: '/produto/:id', element: <ProdutoPage /> },
      { path: '/carrinho', element: <CarrinhoPage /> },
      { path: '/pedido/:token', element: <PedidoPage /> },
      // Protótipos de layout (referência interna, fora do índice de busca)
      { path: '/propostas', element: <CatalogoIndexPage /> },
      { path: '/catalogo/v1', element: <CatalogoV1Page /> },
      { path: '/catalogo/v2', element: <CatalogoV2Page /> },
      { path: '/catalogo/v3', element: <CatalogoV3Page /> },
      { path: '/catalogo/v4', element: <CatalogoV4Page /> },
      { path: '/catalogo/v5', element: <CatalogoV5Page /> },
      { path: '*', element: <NaoEncontradoPage /> },
    ],
  },
])
