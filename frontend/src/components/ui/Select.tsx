import type { ComponentPropsWithRef } from 'react'
import { cn } from '@/lib/utils'
import { Field, type DadosField } from './Field'
import { Icone } from './Icone'
import styles from './Controle.module.css'

/*
 * Select nativo do sistema (melhor no celular) com seta desenhada. Mesmas props de rotulo/erro/dica
 * do Input. `formato="pill"` dá o visual arredondado usado em filtros e ordenação.
 */

export interface SelectProps extends ComponentPropsWithRef<'select'>, DadosField {
  invalido?: boolean
  formato?: 'campo' | 'pill'
  classeCampo?: string
}

export function Select({ rotulo, erro, dica, obrigatorio, rotuloOculto, classeCampo, invalido, formato = 'campo', className, id, children, ...resto }: SelectProps) {
  const montar = (extra: Record<string, unknown>) => (
    <span className={cn(styles.caixaSelect, formato === 'pill' && styles.caixaAuto)}>
      <select
        {...resto}
        {...extra}
        className={cn(styles.controle, styles.selecao, formato === 'pill' && styles.pill, (invalido || erro) && styles.invalido, className)}
      >
        {children}
      </select>
      <Icone nome="chevron-baixo" tamanho={18} />
    </span>
  )

  if (!rotulo && !erro && !dica) return montar({ id, 'aria-invalid': invalido || undefined })
  return (
    <Field id={id} rotulo={rotulo} erro={erro} dica={dica} obrigatorio={obrigatorio} rotuloOculto={rotuloOculto} className={classeCampo}>
      {(c) => montar({ ...c, 'aria-describedby': [c['aria-describedby'], resto['aria-describedby']].filter(Boolean).join(' ') || undefined })}
    </Field>
  )
}
