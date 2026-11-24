import { Logo } from '../components/layout/Logo'
import { PecaEmBranco } from '../features/products/components/PecaEmBranco'
import styles from './NaoEncontradoPage.module.css'
import { Button } from '@/components/ui/Button'

export default function NaoEncontradoPage() {
  return (
    <main className={styles.pagina}>
      <title>Página não encontrada · Layne Personalizados</title>
      <Logo variante="completa" className={styles.logo} />
      <PecaEmBranco className={styles.peca} />
      <h1 className={styles.titulo}>Página não encontrada</h1>
      <p className={styles.texto}>O endereço pode ter mudado. Volte para o catálogo e continue de onde parou.</p>
      <Button to="/catalogo">Ver o catálogo</Button>
    </main>
  )
}
