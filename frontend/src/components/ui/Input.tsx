import type { ComponentPropsWithRef, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Field, type DadosField } from './Field'
import styles from './Controle.module.css'

/*
 * Campo de texto do sistema (altura 48px, fonte 16px para não dar zoom no iOS, foco visível).
 *
 * Com rotulo/erro/dica monta o Field sozinho; sem eles vira só o <input> estilizado
 * (aí passe aria-label). `invalido` ou `erro` pintam a borda. `lateral` é um nó posicionado à
 * direita dentro do campo (ex.: spinner de busca de CEP). `classeCampo` estiliza o contêiner.
 * Para pesquisa use o componente de busca próprio; checkbox/radio/arquivo seguem com estilo próprio.
 */

export interface InputProps extends ComponentPropsWithRef<'input'>, DadosField {
  invalido?: boolean
  lateral?: ReactNode
  classeCampo?: string
}

export function Input({ rotulo, erro, dica, obrigatorio, rotuloOculto, classeCampo, invalido, lateral, className, id, ...resto }: InputProps) {
  const montar = (extra: Record<string, unknown>) => (
    <div className={styles.caixa}>
      <input
        {...resto}
        {...extra}
        className={cn(styles.controle, (invalido || erro) && styles.invalido, lateral && styles.comLateral, className)}
      />
      {lateral}
    </div>
  )

  if (!rotulo && !erro && !dica) return montar({ id, 'aria-invalid': invalido || undefined })
  return (
    <Field id={id} rotulo={rotulo} erro={erro} dica={dica} obrigatorio={obrigatorio} rotuloOculto={rotuloOculto} className={classeCampo}>
      {(c) => montar({ ...c, 'aria-describedby': [c['aria-describedby'], resto['aria-describedby']].filter(Boolean).join(' ') || undefined })}
    </Field>
  )
}
