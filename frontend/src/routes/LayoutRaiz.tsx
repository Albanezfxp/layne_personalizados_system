import { Outlet, ScrollRestoration } from 'react-router-dom'

/** Rota raiz: restaura a rolagem ao trocar de página (ex.: entre as propostas). */
export default function LayoutRaiz() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  )
}
