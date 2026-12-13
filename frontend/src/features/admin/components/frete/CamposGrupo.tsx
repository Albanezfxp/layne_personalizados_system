import { Input } from '../../../../components/ui/Input'
import { PRAZO_MAXIMO_DIAS, type ErrosGrupo, type FormularioGrupo } from './formularioGrupo'
import styles from './frete.module.css'

interface CamposGrupoProps {
  form: FormularioGrupo
  erros: ErrosGrupo
  onMudar: <K extends keyof FormularioGrupo>(campo: K, valor: FormularioGrupo[K]) => void
  /** Mostra "Grupo ativo" (só na edição de um grupo que já existe). */
  comAtivo?: boolean
}

/** Campos de um grupo de frete: usados ao criar, ao editar e ao mover bairros para um grupo novo. */
export function CamposGrupo({ form, erros, onMudar, comAtivo }: CamposGrupoProps) {
  return (
    <div className={styles.campos}>
      <Input
        classeCampo={styles.campoLargo}
        rotulo="Nome do grupo"
        obrigatorio
        value={form.nome}
        maxLength={60}
        erro={erros.nome}
        placeholder="Ex.: Camboinha ao Poço"
        onChange={(e) => onMudar('nome', e.target.value)}
      />
      <Input
        rotulo="Valor do frete (R$)"
        obrigatorio
        inputMode="decimal"
        value={form.valor}
        erro={erros.valor}
        placeholder="6,00"
        onChange={(e) => onMudar('valor', e.target.value)}
      />
      <Input
        rotulo="Prazo (dias)"
        inputMode="numeric"
        value={form.prazo}
        erro={erros.prazo}
        dica={erros.prazo ? undefined : `Opcional, até ${PRAZO_MAXIMO_DIAS}.`}
        placeholder="1"
        onChange={(e) => onMudar('prazo', e.target.value.replace(/\D/g, ''))}
      />
      <label className={`${styles.marcar} ${styles.campoLargo}`}>
        <input
          type="checkbox"
          className={styles.caixa}
          checked={form.aConfirmar}
          onChange={(e) => onMudar('aConfirmar', e.target.checked)}
        />
        <span>
          Valor ainda a confirmar
          <small>O cliente vê “a partir de” no checkout até você confirmar.</small>
        </span>
      </label>
      {comAtivo && (
        <label className={`${styles.marcar} ${styles.campoLargo}`}>
          <input
            type="checkbox"
            className={styles.caixa}
            checked={form.ativo}
            onChange={(e) => onMudar('ativo', e.target.checked)}
          />
          <span>
            Grupo ativo
            <small>Desativado, os bairros deste grupo deixam de aparecer no checkout.</small>
          </span>
        </label>
      )}
    </div>
  )
}
