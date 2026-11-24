import { Select } from '@/components/ui/Select'
import { cx } from '../../../utils/texto'
import { OPCOES_ORDEM, type Ordem } from '../useCatalogo'

interface SeletorOrdemProps {
  id: string
  valor: Ordem
  onMudar: (ordem: Ordem) => void
  rotulo?: string
  className?: string
}

/** Select nativo (melhor no celular) com o componente Select (pill). */
export function SeletorOrdem({ id, valor, onMudar, rotulo = 'Ordenar por', className }: SeletorOrdemProps) {
  return (
    <div className={cx('ordem', className)}>
      <label htmlFor={id} className="ordem-rotulo">
        {rotulo}
      </label>
      <Select id={id} formato="pill" value={valor} onChange={(e) => onMudar(e.target.value as Ordem)}>
        {OPCOES_ORDEM.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </Select>
    </div>
  )
}
