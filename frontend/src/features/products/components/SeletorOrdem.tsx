import { Icone } from '../../../components/ui/Icone'
import { cx } from '../../../utils/texto'
import { OPCOES_ORDEM, type Ordem } from '../useCatalogo'

interface SeletorOrdemProps {
  id: string
  valor: Ordem
  onMudar: (ordem: Ordem) => void
  rotulo?: string
  className?: string
}

/** Select nativo (melhor no celular) com estilo das classes globais .ordem*. */
export function SeletorOrdem({ id, valor, onMudar, rotulo = 'Ordenar por', className }: SeletorOrdemProps) {
  return (
    <div className={cx('ordem', className)}>
      <label htmlFor={id} className="ordem-rotulo">
        {rotulo}
      </label>
      <span className="ordem-caixa">
        <select id={id} value={valor} onChange={(e) => onMudar(e.target.value as Ordem)}>
          {OPCOES_ORDEM.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
        <Icone nome="chevron-baixo" tamanho={18} />
      </span>
    </div>
  )
}
