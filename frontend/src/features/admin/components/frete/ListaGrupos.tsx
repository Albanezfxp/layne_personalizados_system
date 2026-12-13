import { formatarPreco } from '../../../../utils/formatarPreco'
import { emCentavos, textoPrazo, type GrupoFrete } from '../../useFretePainel'
import styles from './frete.module.css'

interface ListaGruposProps {
  grupos: GrupoFrete[]
  atualizando: boolean
  onEditar: (grupo: GrupoFrete) => void
}

type SituacaoGrupo = 'confirmado' | 'confirmar' | 'desativado'
const ROTULO: Record<SituacaoGrupo, string> = { confirmado: 'Confirmado', confirmar: 'A confirmar', desativado: 'Desativado' }

const situacaoDoGrupo = (g: GrupoFrete): SituacaoGrupo => (!g.ativo ? 'desativado' : g.aConfirmar ? 'confirmar' : 'confirmado')

/** Os grupos de frete: poucas linhas, então sem busca nem paginação. */
export function ListaGrupos({ grupos, atualizando, onEditar }: ListaGruposProps) {
  const ordenados = [...grupos].sort(
    (a, b) => a.cidades.join().localeCompare(b.cidades.join(), 'pt-BR') || emCentavos(a.valor) - emCentavos(b.valor) || a.nome.localeCompare(b.nome, 'pt-BR'),
  )

  return (
    <section className={styles.card} aria-label="Grupos de frete" aria-busy={atualizando}>
      <div className={styles.rolagem}>
        <div className={`${styles.tabela} ${styles.tabelaGrupos}`} role="table" aria-label="Grupos de frete">
          <div className={`${styles.linha} ${styles.linhaGrupo} ${styles.cabecalhoLista}`} role="row">
            <span className={styles.th}>Grupo</span>
            <span className={styles.th}>Cidade</span>
            <span className={styles.th}>Bairros</span>
            <span className={styles.th}>Frete</span>
            <span className={styles.th}>Prazo</span>
            <span className={styles.th}>Situação</span>
            <span className={styles.th} aria-hidden="true" />
          </div>

          {ordenados.map((g) => {
            const s = situacaoDoGrupo(g)
            return (
              <div key={g.id} className={`${styles.linha} ${styles.linhaGrupo}`} role="row" data-apagado={s === 'desativado' || undefined}>
                <span className={`${styles.celula} ${styles.aNome}`} data-forte title={g.nome}>
                  {g.nome}
                </span>
                <span className={`${styles.celula} ${styles.aCidades}`} data-mudo data-rotulo="Cidade">
                  {g.cidades.length ? g.cidades.join(' e ') : '—'}
                </span>
                <span className={`${styles.celula} ${styles.aBairros}`} data-rotulo="Bairros">
                  {g.bairros}
                </span>
                <span className={`${styles.celula} ${styles.aFrete}`} data-rotulo="Frete" data-forte>
                  {formatarPreco(emCentavos(g.valor))}
                </span>
                <span className={`${styles.celula} ${styles.aPrazo}`} data-rotulo="Prazo">
                  {textoPrazo(g.prazoDias)}
                </span>
                <span className={`${styles.situacao} ${styles.aSituacao}`} data-situacao={s}>
                  {ROTULO[s]}
                </span>
                <button type="button" className={`${styles.botaoLinha} ${styles.aAcao}`} aria-label={`Editar ${g.nome}`} onClick={() => onEditar(g)}>
                  Editar
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {ordenados.length === 0 && <p className={styles.vazio}>Nenhum grupo de frete ainda. Crie o primeiro em “Novo grupo”.</p>}

      <p className={styles.rodape}>
        <span>
          {ordenados.length} {ordenados.length === 1 ? 'grupo' : 'grupos'}
        </span>
      </p>
    </section>
  )
}
