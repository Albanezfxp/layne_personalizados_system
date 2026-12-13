import { Outlet, ScrollRestoration } from 'react-router-dom'
import { CarregandoGota } from '../components/ui/CarregandoGota'
import { CarrinhoProvider } from '../features/cart/CarrinhoContext'
import { useCatalogoVivo } from '../features/products/catalogoVivo'

/**
 * Rota raiz: carrinho compartilhado entre as páginas e rolagem restaurada ao trocar de página.
 * Espera o catálogo do banco (preços e estoque editados no painel) para o cliente não ver um
 * preço antigo trocar na frente dele; se o banco não responder, abre com o catálogo fixo.
 */
export default function LayoutRaiz() {
  const { pronto } = useCatalogoVivo()
  if (!pronto) return <CarregandoGota texto="Carregando" />
  return (
    <CarrinhoProvider>
      <ScrollRestoration />
      <Outlet />
    </CarrinhoProvider>
  )
}
