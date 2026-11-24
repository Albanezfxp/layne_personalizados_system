import type { ComponentPropsWithRef } from 'react'
import { cn } from '@/lib/utils'
import { Field, type DadosField } from './Field'
import styles from './Controle.module.css'

/*
 * Área de texto do sistema (mesmo visual do Input; cresce na vertical). Aceita rotulo/erro/dica
 * (monta o Field) ou uso direto com aria-label. Fonte 16px e foco visível.
 */

export interface TextareaProps extends ComponentPropsWithRef<'textarea'>, DadosField {
  invalido?: boolean
  classeCampo?: string
}

export function Textarea({ rotulo, erro, dica, obrigatorio, rotuloOculto, classeCampo, invalido, className, id, ...resto }: TextareaProps) {
  const montar = (extra: Record<string, unknown>) => (
    <textarea {...resto} {...extra} className={cn(styles.controle, styles.areaTexto, (invalido || erro) && styles.invalido, className)} />
  )

  if (!rotulo && !erro && !dica) return montar({ id, 'aria-invalid': invalido || undefined })
  return (
    <Field id={id} rotulo={rotulo} erro={erro} dica={dica} obrigatorio={obrigatorio} rotuloOculto={rotuloOculto} className={classeCampo}>
      {(c) => montar({ ...c, 'aria-describedby': [c['aria-describedby'], resto['aria-describedby']].filter(Boolean).join(' ') || undefined })}
    </Field>
  )
}
