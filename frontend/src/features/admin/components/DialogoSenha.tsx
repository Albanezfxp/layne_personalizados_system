import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { LockInput } from '../../../components/ui/LockInput'
import { ErroApi } from '../../../lib/api'
import { Dialogo } from './frete/Dialogo'
import styles from './ValoresOcultos.module.css'

interface DialogoSenhaProps {
  aberto: boolean
  /** Há senha do proprietário no servidor. */
  configurado: boolean
  onFechar: () => void
  /** Rejeita com `ErroApi` quando a senha não serve. */
  onEnviar: (senha: string) => Promise<void>
}

export function DialogoSenha({ aberto, configurado, onFechar, onEnviar }: DialogoSenhaProps) {
  return (
    <Dialogo
      aberto={aberto}
      titulo="Senha do proprietário"
      apoio={
        configurado
          ? 'Faturamento, ticket médio e totais de vendas aparecem por 20 minutos neste navegador.'
          : 'Os valores estão trancados: a senha do proprietário ainda não foi configurada. Peça para quem cuida do site definir OWNER_PASSWORD no servidor e reiniciar o sistema.'
      }
      onFechar={onFechar}
    >
      {configurado ? (
        <Formulario onFechar={onFechar} onEnviar={onEnviar} />
      ) : (
        <div className={styles.acoes}>
          <Button variante="contorno" tamanho="compacto" onClick={onFechar}>
            Fechar
          </Button>
        </div>
      )}
    </Dialogo>
  )
}

/** Só existe com o diálogo aberto: a senha digitada e o erro somem ao fechar. */
function Formulario({ onFechar, onEnviar }: Pick<DialogoSenhaProps, 'onFechar' | 'onEnviar'>) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const campo = useRef<HTMLInputElement>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    if (!senha) {
      setErro('Informe a senha.')
      campo.current?.focus()
      return
    }
    setEnviando(true)
    setErro('')
    try {
      await onEnviar(senha)
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Não deu para conferir a senha. Tente de novo.')
      setEnviando(false)
      campo.current?.focus()
      campo.current?.select()
    }
  }

  return (
    <form className={styles.formulario} onSubmit={enviar} noValidate>
      <LockInput
        ref={campo}
        label="Senha"
        type="password"
        autoComplete="off"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        error={erro || undefined}
      />
      <div className={styles.acoes}>
        <Button variante="contorno" tamanho="compacto" onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" tamanho="compacto" carregando={enviando}>
          Ver valores
        </Button>
      </div>
    </form>
  )
}
