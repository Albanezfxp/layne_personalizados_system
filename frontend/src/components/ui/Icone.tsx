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
