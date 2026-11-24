import { Outlet, ScrollRestoration } from 'react-router-dom'
import { CarrinhoProvider } from '../features/cart/CarrinhoContext'

/** Rota raiz: carrinho compartilhado entre as páginas e rolagem restaurada ao trocar de página. */
export default function LayoutRaiz() {
  return (
    <CarrinhoProvider>
      <ScrollRestoration />
      <Outlet />
    </CarrinhoProvider>
  )
}
