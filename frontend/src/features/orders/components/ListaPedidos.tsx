import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { CarregandoGota } from '@/components/ui/CarregandoGota'
import type { TomPrazo } from '../../admin/prazo'
import type { StatusPedido } from '../tipos'
import { PillStatus } from './PillStatus'
import styles from './ListaPedidos.module.css'

/** Uma linha da lista, já pronta para exibir (Pedidos e Fila de produção montam a sua). */
export interface ItemLista {
  id: string
  codigo: string
  cliente: string
  status: StatusPedido
  /** Canto superior direito: há quanto tempo o pedido foi feito ("há 2 h"). */
  lateral: ReactNode
  /** Situação do prazo: só "atrasado" e "hoje" mudam a cor do texto lateral. */
  tom?: TomPrazo
  /** Linha extra abaixo (a fila de produção mostra produto × quantidade · entrega). */
  apoio?: string
  /** Fila de produção: o próximo a produzir ganha o selo "Próximo". */
  proximo?: boolean
  /** Pedido recém-chegado: a linha pisca e é trazida para a vista. */
  novo?: boolean
  onFimDoDestaque?: () => void
}

interface ListaPedidosProps {
  itens: ItemLista[]
  ativoId: string | undefined
  /** Texto de leitor de tela da lista. */
  rotulo: string
  /** Como a lista se chama nas mensagens: "os pedidos", "a fila". */
  nome: string
  /** Mensagem quando não há nada para mostrar. */
  vazio: string
  /** Há busca ou filtro: o estado vazio oferece limpar. */
  onLimpar?: () => void
  carregando: boolean
  /** Recarga em segundo plano com a lista já na tela. */
  atualizando?: boolean
  primeiraCarga: boolean
  erro: boolean
  /** Há uma resposta anterior: um erro agora é de atualização. */
  temDados: boolean
  /** Monta o link de um pedido (mantém busca e filtro na URL). */
  hrefPedido: (id: string) => string
  /** Celular: conteúdo aberto logo abaixo da linha de `id`; tocar na linha de novo recolhe. */
  expansao?: { id: string | null; conteudo: ReactNode }
  onRecarregar: () => void
}

export function ListaPedidos({
  itens,
  ativoId,
  rotulo,
  nome,
  vazio,
  onLimpar,
  carregando,
  atualizando = false,
  primeiraCarga,
  erro,
  temDados,
  hrefPedido,
  expansao,
  onRecarregar,
}: ListaPedidosProps) {
  const listaRef = useRef<HTMLUListElement>(null)

  // Pedido novo fora da vista: rola até ele.
  const novos = itens.filter((i) => i.novo).map((i) => i.id).join()
  useEffect(() => {
    if (novos) listaRef.current?.querySelector('[data-novo]')?.scrollIntoView({ block: 'nearest' })
  }, [novos])

  return (
    <section className={styles.lista} aria-label={rotulo}>
      {erro && (
        <div className={styles.aviso} role="alert">
          <p>
            {temDados
              ? `Não foi possível atualizar ${nome}. A lista abaixo pode estar desatualizada.`
              : `Não foi possível carregar ${nome}.`}
          </p>
          <Button variante="contorno" tamanho="compacto" onClick={onRecarregar}>
            Tentar de novo
          </Button>
        </div>
      )}

      {!carregando && !erro && itens.length === 0 && (
        <div className={styles.aviso} role="status">
          <p>{vazio}</p>
          {onLimpar && (
            <Button variante="contorno" tamanho="compacto" onClick={onLimpar}>
              Limpar busca e filtro
            </Button>
          )}
        </div>
      )}

      <div className={styles.area}>
        {carregando && (
          <CarregandoGota
            texto={temDados ? `Atualizando ${nome}` : `Carregando ${nome}`}
            local={primeiraCarga ? undefined : itens.length ? 'sobre' : 'bloco'}
          />
        )}
        {atualizando && <CarregandoGota texto={`Atualizando ${nome}`} local={itens.length ? 'sobre' : 'bloco'} />}
        <ul ref={listaRef} className={`${styles.itens} rolagem ${expansao ? styles.semLimite : ''}`}>
          {itens.map((p) => (
            <li key={p.id}>
              <Link
                to={hrefPedido(p.id)}
                className={styles.item}
                aria-current={p.id === ativoId ? 'true' : undefined}
                data-novo={p.novo || undefined}
                aria-expanded={expansao ? expansao.id === p.id : undefined}
                preventScrollReset={Boolean(expansao)}
                onAnimationEnd={p.onFimDoDestaque}
              >
                <span className={styles.codigo}>
                  {p.codigo}
                  {p.proximo && <span className={styles.proximo}>Próximo</span>}
                </span>
                <span className={styles.quando} data-tom={p.tom}>
                  {p.lateral}
                </span>
                <span className={styles.cliente}>{p.cliente}</span>
                <span className={styles.situacao}>
                  <PillStatus status={p.status} />
                </span>
                {p.apoio && <span className={styles.apoio}>{p.apoio}</span>}
              </Link>
              {expansao?.id === p.id && <div className={styles.expandido}>{expansao.conteudo}</div>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
