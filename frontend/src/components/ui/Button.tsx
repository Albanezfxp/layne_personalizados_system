import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cn } from '@/lib/utils'
import styles from './Button.module.css'

/*
 * Padrão de botão do sistema (substitui <button> cru e as antigas classes .btn*).
 *
 * variante: 'primario' (ação principal, rosa) | 'secundario' (escuro) | 'contorno' (borda grafite)
 *           | 'fantasma' (sem fundo) | 'perigo' (ação destrutiva)
 * tamanho:  'normal' (48px) | 'compacto' (44px) | 'icone' (44px redondo; exige aria-label)
 * carregando: mostra spinner, bloqueia clique e marca aria-busy.
 * bloco: ocupa 100% da largura.
 * to: renderiza um <Link> do react-router com o mesmo visual (botão-link).
 * Alvo de toque mínimo de 44px e foco visível em todos os tamanhos.
 */

export type VarianteBotao = 'primario' | 'secundario' | 'contorno' | 'fantasma' | 'perigo'
export type TamanhoBotao = 'normal' | 'compacto' | 'icone'

interface PropsComuns {
  variante?: VarianteBotao
  tamanho?: TamanhoBotao
  carregando?: boolean
  bloco?: boolean
  children?: ReactNode
}

type PropsBotao = PropsComuns & Omit<ComponentPropsWithRef<'button'>, keyof PropsComuns> & { to?: undefined }
type PropsLink = PropsComuns & Omit<LinkProps, keyof PropsComuns> & { to: LinkProps['to'] }

export type ButtonProps = PropsBotao | PropsLink

function classes({ variante = 'primario', tamanho = 'normal', carregando, bloco }: PropsComuns, extra?: string) {
  return cn(
    styles.botao,
    styles[variante],
    tamanho === 'compacto' && styles.compacto,
    tamanho === 'icone' && styles.icone,
    bloco && styles.bloco,
    carregando && styles.carregando,
    extra,
  )
}

export function Button(props: ButtonProps) {
  const { variante, tamanho, carregando, bloco, children, className, ...resto } = props
  const visual = { variante, tamanho, carregando, bloco }
  const conteudo = (
    <>
      {carregando && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </>
  )

  if (resto.to !== undefined) {
    const link = resto as Omit<PropsLink, keyof PropsComuns | 'className'>
    return (
      <Link {...link} className={classes(visual, className)} aria-busy={carregando || undefined}>
        {conteudo}
      </Link>
    )
  }

  const { to: _to, disabled, type = 'button', ...botao } = resto as Omit<PropsBotao, keyof PropsComuns | 'className'>
  return (
    <button {...botao} type={type} className={classes(visual, className)} disabled={disabled || carregando} aria-busy={carregando || undefined}>
      {conteudo}
    </button>
  )
}
