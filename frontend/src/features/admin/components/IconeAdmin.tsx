/* Ícones do painel, grade de 24px com traço único (desenhos da proposta V1 · Vitrine clara). */
const CAMINHOS = {
  dash: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  pedidos: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h4',
  producao: 'M7 8V3h10v5M7 17H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-3M7 14h10v7H7z',
  produtos: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  estoque: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  templates: 'M5 7h11v9a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 4h-2',
  clientes:
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
  frete:
    'M3 6h11v10H3zM14 9h4l3 3v4h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  pagamentos: 'M3 6h18v12H3zM3 10h18M7 15h3',
  emails: 'M3 5h18v14H3zM3 6l9 7 9-7',
  config: 'M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4',
  sair: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  dinheiro:
    'M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.6 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3',
  ticket: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  alerta: 'M12 3l10 18H2zM12 10v4M12 17.5v.5',
  pix: 'M12 3l9 9-9 9-9-9zM8.5 12h7',
  busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  sino: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
} as const

export type NomeIconeAdmin = keyof typeof CAMINHOS

interface IconeAdminProps {
  nome: NomeIconeAdmin
  tamanho?: number
  traco?: number
  className?: string
}

export function IconeAdmin({ nome, tamanho = 22, traco = 1.8, className }: IconeAdminProps) {
  return (
    <svg
      className={className}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={traco}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={CAMINHOS[nome]} />
    </svg>
  )
}

/** Marca da Layne: quatro pingos CMYK e a gota rosa (40 x 40). */
export function MarcaLayne({ tamanho = 40, className }: { tamanho?: number; className?: string }) {
  return (
    <svg className={className} width={tamanho} height={tamanho} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="8" cy="24" r="2.7" fill="#fcd00f" />
      <circle cx="12.4" cy="14.8" r="2.7" fill="#06ac3f" />
      <circle cx="20.8" cy="8.6" r="2.7" fill="#0092d9" />
      <circle cx="31.3" cy="8.3" r="2.7" fill="#703a9c" />
      <path d="M24 14c0 0 8.5 9.5 8.5 15a8.5 8.5 0 0 1-17 0c0-5.5 8.5-15 8.5-15z" fill="#f4274f" />
      <path d="M19.6 28.6a5 5 0 0 0 2.6 4.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  )
}
