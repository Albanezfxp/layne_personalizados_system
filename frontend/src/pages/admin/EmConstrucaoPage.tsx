import { Link } from 'react-router-dom'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import styles from './EmConstrucaoPage.module.css'

/** Telas do menu que ainda não foram feitas: mantém o menu navegável sem levar a um 404. */
export default function EmConstrucaoPage({ titulo }: { titulo: string }) {
  return (
    <>
      <title>{`${titulo} · Painel Layne`}</title>
      <CabecalhoAdmin titulo={titulo} subtitulo="Esta tela ainda vai ser desenhada" />
      <section className={styles.card}>
        <p className={styles.texto}>
          A tela <strong>{titulo}</strong> é um dos próximos passos do painel. Por enquanto, os números principais estão na
          Visão geral.
        </p>
        <Link to="/admin" className={styles.voltar}>
          Voltar para a Visão geral
        </Link>
      </section>
    </>
  )
}
