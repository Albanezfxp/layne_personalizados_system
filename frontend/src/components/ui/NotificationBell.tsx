import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bell } from 'lucide-react'
import styles from './NotificationBell.module.css'

export interface Notification {
  id: string
  message: string
  timestamp: string
  read: boolean
  /** Destino opcional: ao clicar, marca como lida e chama `onNavigate`. */
  href?: string
}

export interface NotificationBellProps {
  notifications: Notification[]
  onMarkAsRead: (id: string) => void
  onMarkAllAsRead?: () => void
  /** Estado aberto controlado. Sem ele, o componente gerencia o próprio estado. */
  isOpen?: boolean
  onOpenChange?: (isOpen: boolean) => void
  /** Mostra o número no selo; com `false`, só um ponto. */
  showCount?: boolean
  onNavigate?: (href: string) => void
}

/** Folga mínima entre o painel e a borda esquerda da tela, em px. */
const MARGEM_TELA = 16

export function NotificationBell({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  isOpen,
  onOpenChange,
  showCount = true,
  onNavigate,
}: NotificationBellProps) {
  const [abertoInterno, setAbertoInterno] = useState(false)
  const aberto = isOpen ?? abertoInterno
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const idPainel = useId()
  const reduzir = useReducedMotion()
  const naoLidas = notifications.filter((n) => !n.read).length

  const definirAberto = useCallback(
    (valor: boolean) => {
      setAbertoInterno(valor)
      onOpenChange?.(valor)
    },
    [onOpenChange],
  )

  // Balança o sino quando chega notificação não lida nova (não na primeira renderização).
  const [balancando, setBalancando] = useState(false)
  const anterior = useRef(naoLidas)
  useEffect(() => {
    if (naoLidas <= anterior.current) {
      anterior.current = naoLidas
      return
    }
    anterior.current = naoLidas
    setBalancando(true)
    const t = setTimeout(() => setBalancando(false), 700)
    return () => clearTimeout(t)
  }, [naoLidas])

  // Fecha com Esc (devolvendo o foco ao sino) e ao clicar fora.
  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        definirAberto(false)
        botao.current?.focus()
      }
    }
    const aoClicar = (e: MouseEvent | TouchEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) definirAberto(false)
    }
    document.addEventListener('keydown', aoTeclar)
    document.addEventListener('mousedown', aoClicar)
    document.addEventListener('touchstart', aoClicar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('mousedown', aoClicar)
      document.removeEventListener('touchstart', aoClicar)
    }
  }, [aberto, definirAberto])

  // O painel abre alinhado à direita do sino; se isso o jogar para fora da tela
  // (sino à esquerda, no celular), empurra para dentro.
  const encaixarNaTela = useCallback((painel: HTMLDivElement | null) => {
    if (!painel || !raiz.current) return
    const falta = MARGEM_TELA - (raiz.current.getBoundingClientRect().right - painel.offsetWidth)
    painel.style.right = falta > 0 ? `${-falta}px` : ''
    painel.style.transformOrigin = falta > 0 ? 'top left' : ''
  }, [])

  const rotulo =
    naoLidas === 0
      ? 'Notificações, nenhuma nova'
      : `Notificações, ${naoLidas} ${naoLidas === 1 ? 'nova' : 'novas'}`

  return (
    <div className={styles.raiz} ref={raiz}>
      <button
        ref={botao}
        type="button"
        className={styles.sino}
        aria-label={rotulo}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={idPainel}
        onClick={() => definirAberto(!aberto)}
      >
        <motion.span
          className={styles.icone}
          animate={balancando && !reduzir ? { rotate: [0, 16, -14, 10, -8, 4, 0] } : { rotate: 0 }}
          transition={{ duration: 0.7, ease: 'easeInOut' }}
        >
          <Bell size={20} strokeWidth={1.9} aria-hidden="true" />
        </motion.span>
        <AnimatePresence>
          {naoLidas > 0 && (
            <motion.span
              key={showCount ? 'selo' : 'ponto'}
              className={showCount ? styles.selo : styles.ponto}
              aria-hidden="true"
              initial={reduzir ? false : { scale: 0.3, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.3, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            >
              {showCount ? (naoLidas > 9 ? '9+' : naoLidas) : null}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {aberto && (
        <motion.div
          ref={encaixarNaTela}
          id={idPainel}
          className={styles.painel}
          role="dialog"
          aria-label="Notificações"
          initial={reduzir ? false : { opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <div className={styles.cabecalho}>
            <h3 className={styles.titulo}>Notificações</h3>
            {naoLidas > 0 && onMarkAllAsRead && (
              <button type="button" className={styles.marcarTodas} onClick={onMarkAllAsRead}>
                Marcar todas como lidas
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className={styles.vazio}>Nenhuma notificação por aqui.</p>
          ) : (
            <ul className={styles.lista}>
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={styles.item}
                    data-lida={n.read || undefined}
                    onClick={() => {
                      if (!n.read) onMarkAsRead(n.id)
                      if (n.href && onNavigate) {
                        definirAberto(false)
                        onNavigate(n.href)
                      }
                    }}
                    aria-label={`${n.message} ${n.timestamp}${n.read ? '' : '. Marcar como lida'}`}
                  >
                    <span className={styles.bolinha} aria-hidden="true" />
                    <span className={styles.texto}>
                      <span className={styles.mensagem}>{n.message}</span>
                      <span className={styles.quando}>{n.timestamp}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
