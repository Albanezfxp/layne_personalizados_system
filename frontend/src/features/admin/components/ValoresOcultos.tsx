import { Button, type VarianteBotao } from '../../../components/ui/Button'
import { useValores } from '../ValoresContext'
import styles from './ValoresOcultos.module.css'

function Cadeado() {
  return (
    <svg className={styles.cadeado} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
    </svg>
  )
}

/** No lugar de um número protegido. */
export function ValorOculto({ moeda = true }: { moeda?: boolean }) {
  return (
    <>
      <span aria-hidden="true">{moeda ? 'R$ ' : ''}••••</span>
      <span className="sr-only">Valor oculto</span>
    </>
  )
}

export function BotaoVerValores({ variante = 'contorno' }: { variante?: VarianteBotao }) {
  const { pedirSenha } = useValores()
  return (
    <Button variante={variante} tamanho="compacto" className={styles.botao} onClick={pedirSenha}>
      <Cadeado />
      Ver valores
    </Button>
  )
}

/** Bloco no lugar de um gráfico, ou aviso em cima de uma lista com colunas ocultas. */
export function AvisoValoresOcultos({
  titulo,
  texto = 'Visível só para o proprietário.',
  escuro = false,
  comBotao = true,
}: {
  titulo: string
  texto?: string
  /** Sobre o bloco escuro da Visão geral. */
  escuro?: boolean
  comBotao?: boolean
}) {
  return (
    <div className={styles.aviso} data-escuro={escuro || undefined}>
      <div className={styles.textos}>
        <h3 className={styles.titulo}>{titulo}</h3>
        <p className={styles.texto}>{texto}</p>
      </div>
      {comBotao && <BotaoVerValores variante={escuro ? 'primario' : 'contorno'} />}
    </div>
  )
}
