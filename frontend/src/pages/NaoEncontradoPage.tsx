import { Link } from 'react-router-dom'
import { Logo } from '../components/layout/Logo'
import styles from './NaoEncontradoPage.module.css'

export default function NaoEncontradoPage() {
  return (
    <main className={styles.pagina}>
      <title>Página não encontrada · Layne Personalizados</title>
      <Logo variante="completa" className={styles.logo} />
      <h1 className={styles.titulo}>Página não encontrada</h1>
      <p className={styles.texto}>O endereço pode ter mudado. Volte para o catálogo e continue de onde parou.</p>
      <Link to="/catalogo" className="btn btn-primario">
        Ver o catálogo
      </Link>
    </main>
  )
}
