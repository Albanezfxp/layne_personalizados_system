import { useContext, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { MENU_ADMIN } from '../navegacao'
import { NovidadesFilaContext } from '../NovidadesFilaContext'
import type { ContadoresMenu } from '../tipos'
import { IconeAdmin, MarcaLayne } from './IconeAdmin'
import styles from './NavAdmin.module.css'

/**
 * Menu lateral recolhido: só ícones. Abre por cima do conteúdo no hover e
 * também com o foco do teclado (:focus-within). No celular vira uma barra no topo.
 */
export function NavAdmin({ contadores }: { contadores: ContadoresMenu }) {
  const [aberto, setAberto] = useState(false)
  // Celular: o menu abre pelo botão de três pingos e fecha ao trocar de tela ou com Esc.
  const [menu, setMenu] = useState(false)
  const botaoMenu = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  useEffect(() => setMenu(false), [pathname])
  useEffect(() => {
    if (!menu) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      botaoMenu.current?.focus()
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [menu])
  const navRef = useRef<HTMLElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const { logout } = useAuth()
  const navegar = useNavigate()
  const { novos } = useContext(NovidadesFilaContext)
  // Estoque mostra o que está pendente; a fila de produção, só o que chegou e ainda não foi visto.
  const valores: ContadoresMenu = { ...contadores, producao: novos }

  async function sair() {
    try {
      await logout()
    } finally {
      navegar('/admin/login', { replace: true })
    }
  }

  const cancelarFechamento = () => {
    window.clearTimeout(timer.current)
  }

  const abrir = () => {
    cancelarFechamento()
    setAberto(true)
  }

  // Ao tirar o mouse, espera 400ms antes de recolher (e solta o foco deixado pelo clique)
  const agendarFechamento = () => {
    cancelarFechamento()
    timer.current = window.setTimeout(() => {
      setAberto(false)
      const ativo = document.activeElement
      if (ativo instanceof HTMLElement && navRef.current?.contains(ativo)) ativo.blur()
    }, 400)
  }

  useEffect(() => cancelarFechamento, [])

  return (
    <div className={styles.slot} data-menu={menu}>
      <button
        ref={botaoMenu}
        type="button"
        className={styles.hamburguer}
        aria-label={menu ? 'Fechar o menu' : 'Abrir o menu'}
        aria-expanded={menu}
        aria-controls="menu-painel"
        onClick={() => setMenu((v) => !v)}
      >
        <span className={styles.risco} />
        <span className={styles.risco} />
        <span className={styles.risco} />
        {!menu && novos > 0 && <span className={styles.avisoMenu} />}
      </button>
      {menu && <div className={styles.veu} aria-hidden="true" onClick={() => setMenu(false)} />}
      <nav
        id="menu-painel"
        ref={navRef}
        className={styles.nav}
        aria-label="Menu do painel"
        data-aberto={aberto}
        onMouseEnter={abrir}
        onMouseLeave={agendarFechamento}
        onFocus={(e) => {
          // só teclado abre por foco; clique com mouse não deve prender o menu aberto
          if (e.target.matches(':focus-visible')) abrir()
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) agendarFechamento()
        }}
      >
        <Link className={styles.marca} to="/admin" aria-label="Layne Personalizados, painel da loja">
          <MarcaLayne className={styles.marcaSimbolo} />
          <span className={`${styles.rot} ${styles.marcaTexto}`} aria-hidden="true">
            <span className={styles.marcaNome}>Layne</span>
            <span className={styles.marcaApoio}>Painel da loja</span>
          </span>
        </Link>

        {MENU_ADMIN.map((grupo) => (
          <div key={grupo.titulo} className={styles.grupoLista} role="group" aria-label={grupo.titulo}>
            {grupo.itens.map((item) => {
              const n = item.contador ? valores[item.contador] : 0
              const chegada = item.contador === 'producao'
              const apoio = chegada ? (n === 1 ? 'pedido novo' : 'pedidos novos') : 'pendentes'
              return (
                <NavLink
                  key={item.caminho}
                  to={item.caminho}
                  end
                  className={({ isActive }) => `${styles.item} ${isActive ? styles.ativo : ''}`}
                  onClick={() => setMenu(false)}
                >
                  <span className={styles.ic}>
                    <IconeAdmin nome={item.icone} />
                    {n > 0 &&
                      (chegada ? (
                        <span key={n} className={styles.chip} aria-hidden="true">
                          {n > 9 ? '9+' : n}
                        </span>
                      ) : (
                        <span className={styles.pt} />
                      ))}
                  </span>
                  <span className={`${styles.rot} ${styles.txt}`}>
                    {item.rotulo}
                    {n > 0 && (
                      <span className="sr-only">
                        , {n} {apoio}
                      </span>
                    )}
                  </span>
                  {n > 0 && (
                    <span className={`${styles.rot} ${styles.badge}`} aria-hidden="true">
                      {n}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}

        <div className={styles.espaco} />
        <button type="button" className={`${styles.item} ${styles.itemBotao}`} onClick={() => void sair()}>
          <span className={styles.ic}>
            <IconeAdmin nome="sair" />
          </span>
          <span className={`${styles.rot} ${styles.txt}`}>Sair</span>
        </button>
      </nav>
    </div>
  )
}
