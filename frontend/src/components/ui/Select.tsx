import { Children, isValidElement, useState, type ChangeEvent, type ComponentPropsWithRef, type ReactNode } from 'react'
import { Field, type DadosField } from './Field'
import { GooeyMenu } from './GooeyMenu'

/*
 * Select do sistema, agora com o GooeyMenu por dentro. Mantém a API do <select>: filhos <option>,
 * value/defaultValue/onChange (e.target.value), name (enviado por um input hidden), disabled, id.
 * Mesmas props de rotulo/erro/dica do Input. `formato="pill"` dá o visual arredondado de filtros;
 * `variante="suave"` é o visual do filtro do painel e do checkout. Com `placeholder`, valor vazio não
 * marca opção nenhuma. `data-campo` vai para o botão gatilho.
 */

export interface SelectProps extends Omit<ComponentPropsWithRef<'select'>, 'ref'>, DadosField {
  invalido?: boolean
  formato?: 'campo' | 'pill'
  classeCampo?: string
  variante?: 'suave'
  /** Texto enquanto nada está escolhido; não é uma opção da lista. */
  placeholder?: string
  'data-campo'?: string
}

interface OpcaoSelect {
  valor: string
  rotulo: string
}

function textoDe(no: ReactNode): string {
  if (no == null || typeof no === 'boolean') return ''
  if (typeof no === 'string' || typeof no === 'number') return String(no)
  if (Array.isArray(no)) return no.map(textoDe).join('')
  if (isValidElement<{ children?: ReactNode }>(no)) return textoDe(no.props.children)
  return ''
}

function lerOpcoes(filhos: ReactNode): OpcaoSelect[] {
  const lista: OpcaoSelect[] = []
  Children.forEach(filhos, (f) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode }>(f)) return
    if (f.type === 'option') {
      const rotulo = textoDe(f.props.children)
      lista.push({ valor: f.props.value != null ? String(f.props.value) : rotulo, rotulo })
    } else if (f.props.children) {
      lista.push(...lerOpcoes(f.props.children))
    }
  })
  return lista
}

export function Select({
  rotulo,
  erro,
  dica,
  obrigatorio,
  rotuloOculto,
  classeCampo,
  invalido,
  formato = 'campo',
  variante,
  placeholder,
  'data-campo': dataCampo,
  className,
  id,
  children,
  value,
  defaultValue,
  onChange,
  name,
  disabled,
  ...resto
}: SelectProps) {
  const opcoes = lerOpcoes(children)
  const [interno, setInterno] = useState(
    defaultValue != null ? String(defaultValue) : placeholder != null ? '' : (opcoes[0]?.valor ?? ''),
  )
  const atual = value != null ? String(value) : interno
  const opcaoAtual = opcoes.find((o) => o.valor === atual) ?? (placeholder != null ? undefined : opcoes[0])
  const descritoPor = resto['aria-describedby']

  const montar = (extra: { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => (
    <>
      <GooeyMenu
        id={extra.id}
        options={opcoes.map((o) => o.rotulo)}
        value={opcaoAtual?.rotulo ?? ''}
        placeholder={placeholder}
        rotulo={textoDe(rotulo) || undefined}
        variante={variante}
        data-campo={dataCampo}
        disabled={disabled}
        aria-describedby={extra['aria-describedby']}
        aria-invalid={invalido || erro ? true : undefined}
        claro={formato === 'campo'}
        bloco={formato === 'campo'}
        className={className}
        onSelect={(_, i) => {
          const novo = opcoes[i].valor
          if (value == null) setInterno(novo)
          const alvo = { value: novo, name, id: extra.id }
          onChange?.({ target: alvo, currentTarget: alvo } as unknown as ChangeEvent<HTMLSelectElement>)
        }}
      />
      {name && <input type="hidden" name={name} value={opcaoAtual?.valor ?? ''} disabled={disabled} />}
    </>
  )

  if (!rotulo && !erro && !dica) return montar({ id, 'aria-describedby': descritoPor, 'aria-invalid': invalido || undefined })
  return (
    <Field id={id} rotulo={rotulo} erro={erro} dica={dica} obrigatorio={obrigatorio} rotuloOculto={rotuloOculto} className={classeCampo}>
      {(c) => montar({ ...c, 'aria-describedby': [c['aria-describedby'], descritoPor].filter(Boolean).join(' ') || undefined })}
    </Field>
  )
}
