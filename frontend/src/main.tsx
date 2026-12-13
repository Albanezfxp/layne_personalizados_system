import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/montserrat'
import '@fontsource-variable/nunito-sans'
import './index.css'
import App from './App.tsx'
import { carregarCatalogo } from './features/products/catalogoVivo'

// A loja começa a buscar o catálogo do banco já na abertura, em paralelo ao carregamento das telas.
// O painel (/admin) não usa esse catálogo.
if (!window.location.pathname.startsWith('/admin')) void carregarCatalogo()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
