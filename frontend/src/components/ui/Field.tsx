import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icone } from './Icone'
import styles from './Field.module.css'

/*
 * Campo de formulário: rótulo + controle + erro + dica (padrão do sistema).
 *
 * Use com render-prop; ele entrega id, aria-describedby e aria-invalid já ligados:
 *   <Field rotulo="Nome" erro={erro} dica="Como no documento">
 *     {(campo) => <Input {...campo} value={v} onChange={...} />}
 *   </Field>
 * Input, Textarea e Select aceitam as mesmas props e também podem receber rotulo/erro/dica
 * diretamente, o que monta o Field por dentro.
 */

export interface PropsControle {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
  required?: boolean
}

export interface DadosField {
  rotulo?: ReactNode
  erro?: string
  dica?: string
  obrigatorio?: boolean
  /** Rótulo só para leitores de tela. */
  rotuloOculto?: boolean
}

interface FieldProps extends DadosField {
  id?: string
  className?: string
  children: (controle: PropsControle) => ReactNode
}

export function Field({ id: idFora, rotulo, erro, dica, obrigatorio, rotuloOculto, className, children }: FieldProps) {
  const idAuto = useId()
  const id = idFora ?? idAuto
  const idErro = `${id}-erro`
  const idDica = `${id}-dica`
  const descricao = [erro && idErro, dica && idDica].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn(styles.campo, className)}>
      {rotulo && (
        <label htmlFor={id} className={cn(styles.rotulo, rotuloOculto && 'sr-only')}>
          {rotulo}
          {obrigatorio && (
            <span className={styles.obrigatorio} aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
      )}
      {children({ id, 'aria-describedby': descricao, 'aria-invalid': erro ? true : undefined, required: obrigatorio || undefined })}
      {erro ? (
        <p id={idErro} className={styles.erro}>
          <Icone nome="alerta" tamanho={14} />
          {erro}
        </p>
      ) : (
        dica && (
          <p id={idDica} className={styles.dica}>
            {dica}
          </p>
        )
      )}
    </div>
  )
}
