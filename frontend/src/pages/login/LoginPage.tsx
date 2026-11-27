import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
// Hook criado por outro agente em features/auth; conferir o caminho exato se mudar.
import { useAuth } from '../../features/auth/useAuth'
import styles from './LoginPage.module.css'

function Mira({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" className={className}>
      <circle cx="20" cy="20" r="11" fill="none" stroke="#8a8a8a" strokeWidth="1.2" />
      <path d="M20 0v40M0 20h40" stroke="#8a8a8a" strokeWidth="1.2" />
    </svg>
  )
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [manter, setManter] = useState(false)
  const [mostrar, setMostrar] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const senhaRef = useRef<HTMLInputElement>(null)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (carregando) return
    setErro('')
    setCarregando(true)
    try {
      await login(email.trim(), senha, manter)
      navigate('/admin', { replace: true })
    } catch (err) {
      setErro(err instanceof Error && err.message ? err.message : 'Não foi possível entrar. Tente de novo.')
      setCarregando(false)
      // Devolve o foco à senha, já selecionada, para tentar de novo sem procurar o campo.
      senhaRef.current?.focus()
      senhaRef.current?.select()
    }
  }

  return (
    <main className={styles.tela}>
      <Mira className={styles.miraTopo} />
      <Mira className={styles.miraBase} />

      <section className={styles.folha}>
        <span aria-hidden="true" className={`${styles.corte} ${styles.corteTE}`} />
        <span aria-hidden="true" className={`${styles.corte} ${styles.corteTD}`} />
        <span aria-hidden="true" className={`${styles.corte} ${styles.corteBE}`} />
        <span aria-hidden="true" className={`${styles.corte} ${styles.corteBD}`} />

        <div className={styles.topo}>
          <svg width="30" height="32" viewBox="0 0 40 44" aria-hidden="true">
            <path d="M20 6C20 6 7 21 7 29.5a13 13 0 0 0 26 0C33 21 20 6 20 6Z" fill="#f4274f" />
          </svg>
        </div>

        <div>
          <h1 className={styles.titulo}>Entrar na produção</h1>
          <p className={styles.apoio}>Acesso da equipe Layne Personalizados.</p>
        </div>

        <form className={styles.form} onSubmit={enviar} noValidate={false}>
          <div>
            <label htmlFor="login-email" className={styles.label}>
              E-mail
            </label>
            <input
              id="login-email"
              className={styles.campo}
              type="email"
              name="email"
              autoComplete="username"
              placeholder="seu@email.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={erro ? 'login-erro' : undefined}
            />
          </div>

          <div>
            <label htmlFor="login-senha" className={styles.label}>
              Senha
            </label>
            <div className={styles.campoSenha}>
              <input
                id="login-senha"
                ref={senhaRef}
                className={styles.inputSenha}
                type={mostrar ? 'text' : 'password'}
                name="senha"
                autoComplete="current-password"
                placeholder="Sua senha"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                aria-describedby={erro ? 'login-erro' : undefined}
              />
              <button
                type="button"
                className={styles.olho}
                aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={mostrar}
                onClick={() => setMostrar((v) => !v)}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {mostrar ? (
                    <>
                      <path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 4.06-5.06M9.9 5.24A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.16 3.19M14.12 14.12A3 3 0 1 1 9.88 9.88" />
                      <path d="M2 2l20 20" />
                    </>
                  ) : (
                    <>
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  )}
                </svg>
              </button>
            </div>
          </div>

          <div className={styles.linhaOpcoes}>
            <label className={styles.manter}>
              <input
                type="checkbox"
                className={styles.caixa}
                checked={manter}
                onChange={(e) => setManter(e.target.checked)}
              />
              Manter conectado
            </label>
            <a href="#" className={styles.esqueci}>
              Esqueci a senha
            </a>
          </div>

          <div id="login-erro" role="alert" aria-live="assertive" className={styles.erroZona}>
            {erro && (
              <p className={styles.erro}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <span>{erro}</span>
              </p>
            )}
          </div>

          <button type="submit" className={styles.entrar} aria-disabled={carregando} aria-busy={carregando}>
            {carregando ? 'Entrando…' : 'Entrar'}
            {carregando ? (
              <span className={styles.spinner} aria-hidden="true" />
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            )}
          </button>
        </form>

        <div className={styles.rodape}>
          <div aria-hidden="true" className={styles.cmyk}>
            <span style={{ background: '#0092d9' }} />
            <span style={{ background: '#f4274f' }} />
            <span style={{ background: '#fcd00f' }} />
            <span style={{ background: '#262626' }} />
            <span style={{ background: '#06ac3f' }} />
            <span style={{ background: '#703a9c' }} />
          </div>
          <Link to="/" className={styles.voltar}>
            ← voltar à loja
          </Link>
        </div>
      </section>
    </main>
  )
}

export default LoginPage
