import { useEffect, useId, useRef, type MouseEvent } from 'react'
import { Icone } from '../../../components/ui/Icone'
import { cx } from '../../../utils/texto'
import { CORES_DISPONIVEIS, FAIXAS_PRECO, rotuloQuantidade } from '../catalogo'
import { estiloCor } from '../estiloCor'
import type { Catalogo } from '../useCatalogo'
import styles from './FolhaFiltros.module.css'
import { Button } from '@/components/ui/Button'

interface FolhaFiltrosProps {
  catalogo: Catalogo
  aberta: boolean
  onFechar: () => void
}

/** Filtros em <dialog> modal: folha inferior no celular, gaveta lateral no desktop. */
export function FolhaFiltros({ catalogo, aberta, onFechar }: FolhaFiltrosProps) {
  const id = useId()
  const dialogoRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (!dialogo) return
    if (aberta && !dialogo.open) dialogo.showModal()
    if (!aberta && dialogo.open) dialogo.close()
  }, [aberta])

  function cliqueNoFundo(evento: MouseEvent<HTMLDialogElement>) {
    // Clique no véu (fora do conteúdo) fecha.
    if (evento.target === evento.currentTarget) onFechar()
  }

  const faixaAtual =
    FAIXAS_PRECO.find((f) => f.min === catalogo.faixaPreco.min && f.max === catalogo.faixaPreco.max)?.id ?? 'qualquer'

  return (
    <dialog
      ref={dialogoRef}
      className={styles.folha}
      aria-labelledby={`${id}-titulo`}
      onClick={cliqueNoFundo}
      onClose={onFechar}
    >
      <div className={styles.conteudo}>
        <div className={styles.topo}>
          <h2 id={`${id}-titulo`} className={styles.titulo}>
            Filtros
          </h2>
          <Button variante="contorno" tamanho="icone" onClick={onFechar} aria-label="Fechar filtros">
            <Icone nome="fechar" />
          </Button>
        </div>

        <div className={styles.corpo}>
          <fieldset className={styles.grupo}>
            <legend className={styles.grupoTitulo}>Cor do produto</legend>
            <ul className={styles.cores}>
              {CORES_DISPONIVEIS.map((cor) => (
                <li key={cor.id}>
                  <label className={styles.opcaoCor}>
                    <input
                      type="checkbox"
                      className={styles.checkOculto}
                      checked={catalogo.cores.includes(cor.id)}
                      onChange={() => catalogo.alternarCor(cor.id)}
                    />
                    <span
                      className={cx(styles.ponto, cor.translucida && styles.pontoTranslucido)}
                      style={estiloCor(cor)}
                      aria-hidden="true"
                    >
                      <Icone nome="check" tamanho={14} className={styles.pontoCheck} />
                    </span>
                    {cor.nome}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset className={styles.grupo}>
            <legend className={styles.grupoTitulo}>Preço</legend>
            <div className={styles.faixas}>
              {FAIXAS_PRECO.map((faixa) => (
                <label key={faixa.id} className={styles.faixa}>
                  <input
                    type="radio"
                    name={`${id}-preco`}
                    className={styles.checkOculto}
                    checked={faixaAtual === faixa.id}
                    onChange={() => catalogo.definirFaixaPreco({ min: faixa.min, max: faixa.max })}
                  />
                  <span className={styles.faixaRotulo}>{faixa.rotulo}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.grupo}>
            <legend className={styles.grupoTitulo}>Tipo</legend>
            <label className={styles.opcao}>
              <input
                type="checkbox"
                checked={catalogo.apenasPersonalizaveis}
                onChange={(e) => catalogo.definirApenasPersonalizaveis(e.target.checked)}
              />
              Só produtos personalizáveis
            </label>
          </fieldset>
        </div>

        <div className={styles.rodape}>
          <Button variante="contorno" tamanho="compacto" onClick={catalogo.limparFiltros}>
            Limpar
          </Button>
          <Button tamanho="compacto" onClick={onFechar}>
            {catalogo.total === 0 ? 'Nenhum resultado' : `Ver ${rotuloQuantidade(catalogo.total).toLowerCase()}`}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
