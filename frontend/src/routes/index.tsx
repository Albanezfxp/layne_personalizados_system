import { Navigate, createBrowserRouter } from 'react-router-dom'
import CatalogoIndexPage from '../pages/catalogo/CatalogoIndexPage'
import CatalogoV1Page from '../pages/catalogo/v1/CatalogoV1Page'
import CatalogoV2Page from '../pages/catalogo/v2/CatalogoV2Page'
import CatalogoV3Page from '../pages/catalogo/v3/CatalogoV3Page'
import CatalogoV4Page from '../pages/catalogo/v4/CatalogoV4Page'
import CatalogoV5Page from '../pages/catalogo/v5/CatalogoV5Page'
import NaoEncontradoPage from '../pages/NaoEncontradoPage'
import LayoutRaiz from './LayoutRaiz'

export const router = createBrowserRouter([
  {
    element: <LayoutRaiz />,
    children: [
      { path: '/', element: <Navigate to="/catalogo" replace /> },
      { path: '/catalogo', element: <CatalogoIndexPage /> },
      { path: '/catalogo/v1', element: <CatalogoV1Page /> },
      { path: '/catalogo/v2', element: <CatalogoV2Page /> },
      { path: '/catalogo/v3', element: <CatalogoV3Page /> },
      { path: '/catalogo/v4', element: <CatalogoV4Page /> },
      { path: '/catalogo/v5', element: <CatalogoV5Page /> },
      { path: '*', element: <NaoEncontradoPage /> },
    ],
  },
])
