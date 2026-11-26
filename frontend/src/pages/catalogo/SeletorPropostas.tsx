import { Link, NavLink } from 'react-router-dom'
import { Icone } from '../../components/ui/Icone'
import { PROPOSTAS, type IdProposta } from './propostas'
import styles from './SeletorPropostas.module.css'

/** Faixa de protótipo (não faz parte do design da loja): troca rápida entre as 5 propostas. */
export function SeletorPropostas({ atual }: { atual: IdProposta }) {
  const proposta = PROPOSTAS.find((p) => p.id === atual)
  return (
    <nav className={styles.faixa} aria-label="Propostas de catálogo">
      <meta name="robots" content="noindex" />
      <div className={styles.interno}>
        <Link to="/propostas" className={styles.voltar}>
          <Icone nome="seta-esquerda" tamanho={16} />
          Propostas
        </Link>
        {proposta && (
          <p className={styles.atual}>
            {proposta.nome} <span className={styles.nota}>· dados de exemplo</span>
          </p>
        )}
        <ol className={styles.lista}>
          {PROPOSTAS.map((p) => (
            <li key={p.id}>
              <NavLink to={p.rota} className={styles.numero} aria-label={`Proposta ${p.numero}: ${p.nome}`}>
                {p.numero}
              </NavLink>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  )
}
