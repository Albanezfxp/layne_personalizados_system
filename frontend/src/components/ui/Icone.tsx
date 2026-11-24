import type { ReactNode } from 'react'

export type NomeIcone =
  | 'busca'
  | 'sacola'
  | 'lapis'
  | 'filtro'
  | 'fechar'
  | 'seta-direita'
  | 'seta-esquerda'
  | 'chevron-baixo'
  | 'chevron-esquerda'
  | 'chevron-direita'
  | 'check'
  | 'cartao'
  | 'caminhao'
  | 'mensagem'
  | 'aprovar'
  | 'area'
  | 'imagem'
  | 'pausar'
  | 'tocar'
  | 'alerta'
  | 'lixeira'
  | 'loja'
  | 'pix'
  | 'mais'
  | 'menos'
  | 'baixar'

/* Ícones desenhados em grade de 24px, traço único de 1,75px. */
const DESENHOS: Record<NomeIcone, ReactNode> = {
  busca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.4-4.4" />
    </>
  ),
  sacola: (
    <>
      <path d="M5.5 8.5h13l-.9 11.1a1.6 1.6 0 0 1-1.6 1.4H8a1.6 1.6 0 0 1-1.6-1.4z" />
      <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
    </>
  ),
  lapis: (
    <>
      <path d="M4 20h3.6L19 8.6a2.55 2.55 0 0 0-3.6-3.6L4 16.4z" />
      <path d="m13.8 6.6 3.6 3.6" />
    </>
  ),
  filtro: (
    <>
      <path d="M4 7h9m4 0h3M4 12h3m4 0h9M4 17h11m4 0h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
  fechar: <path d="M6 6l12 12M18 6 6 18" />,
  'seta-direita': <path d="M5 12h14m-6-6 6 6-6 6" />,
  'seta-esquerda': <path d="M19 12H5m6-6-6 6 6 6" />,
  'chevron-baixo': <path d="m6 9 6 6 6-6" />,
  'chevron-esquerda': <path d="m15 6-6 6 6 6" />,
  'chevron-direita': <path d="m9 6 6 6-6 6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  cartao: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 14.5h3" />
    </>
  ),
  caminhao: (
    <>
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3.5 3.5v2.5h-7.5" />
      <circle cx="7" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  mensagem: <path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.1A8 8 0 1 1 20 11.5z" />,
  aprovar: (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </>
  ),
  area: (
    <>
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
      <path d="M9 12h6" />
    </>
  ),
  imagem: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="9" cy="9.5" r="1.6" />
      <path d="m20.5 15.5-4.6-4.6a1.2 1.2 0 0 0-1.7 0L5.5 19.5" />
    </>
  ),
  pausar: <path d="M9 6.5v11M15 6.5v11" />,
  tocar: <path d="M8 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.2 5.1a.8.8 0 0 0-1.2.7z" />,
  alerta: (
    <>
      <path d="M10.6 4.3 3.2 17.5a1.6 1.6 0 0 0 1.4 2.4h14.8a1.6 1.6 0 0 0 1.4-2.4L13.4 4.3a1.6 1.6 0 0 0-2.8 0z" />
      <path d="M12 10v3.5M12 16.6v.1" />
    </>
  ),
  lixeira: (
    <>
      <path d="M4.5 7h15M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="m6.5 7 .8 11.6A1.6 1.6 0 0 0 8.9 20h6.2a1.6 1.6 0 0 0 1.6-1.4L17.5 7M10.5 11v5M13.5 11v5" />
    </>
  ),
  loja: (
    <>
      <path d="M4 9.5 5.4 5a1.4 1.4 0 0 1 1.3-1h10.6a1.4 1.4 0 0 1 1.3 1L20 9.5" />
      <path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
      <path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" />
    </>
  ),
  pix: (
    <>
      <path d="M9.9 4.6a3 3 0 0 1 4.2 0l5.3 5.3a3 3 0 0 1 0 4.2l-5.3 5.3a3 3 0 0 1-4.2 0l-5.3-5.3a3 3 0 0 1 0-4.2z" />
      <path d="m7.5 9 3 3-3 3M16.5 9l-3 3 3 3" />
    </>
  ),
  mais: <path d="M12 5.5v13M5.5 12h13" />,
  menos: <path d="M5.5 12h13" />,
  baixar: <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" />,
}

interface IconeProps {
  nome: NomeIcone
  tamanho?: number
  className?: string
}

export function Icone({ nome, tamanho = 20, className }: IconeProps) {
  return (
    <svg
      className={className}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DESENHOS[nome]}
    </svg>
  )
}
