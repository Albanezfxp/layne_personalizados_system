import { useState, type FormEvent } from 'react'
import { Button } from '../../../../components/ui/Button'
import type { DadosGrupo, GrupoFrete } from '../../useFretePainel'
import { CamposGrupo } from './CamposGrupo'
import { Dialogo } from './Dialogo'
import { dadosDe, formularioDe, mensagemDeErro, validarGrupo, type ErrosGrupo, type FormularioGrupo } from './formularioGrupo'
import styles from './frete.module.css'

interface DialogoGrupoProps {
  aberto: boolean
  /** O grupo em edição; `null` cria um novo. */
  grupo: GrupoFrete | null
  onSalvar: (dados: DadosGrupo) => Promise<void>
  onExcluir: () => Promise<void>
  onFechar: () => void
}

export function DialogoGrupo({ aberto, grupo, onSalvar, onExcluir, onFechar }: DialogoGrupoProps) {
  return (
    <Dialogo
      aberto={aberto}
      titulo={grupo ? 'Editar grupo de frete' : 'Novo grupo de frete'}
      apoio={
        grupo
          ? 'A mudança vale para todos os bairros do grupo.'
          : 'Depois de criar, mova os bairros para ele na lista de bairros.'
      }
      onFechar={onFechar}
    >
      {/* Montado só com o diálogo aberto: cada abertura começa do zero. */}
      <CorpoGrupo grupo={grupo} onSalvar={onSalvar} onExcluir={onExcluir} onFechar={onFechar} />
    </Dialogo>
  )
}

function CorpoGrupo({ grupo, onSalvar, onExcluir, onFechar }: Omit<DialogoGrupoProps, 'aberto'>) {
  const [form, setForm] = useState<FormularioGrupo>(() => formularioDe(grupo))
  const [erros, setErros] = useState<ErrosGrupo>({})
  const [falha, setFalha] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  function mudar<K extends keyof FormularioGrupo>(campo: K, valor: FormularioGrupo[K]) {
    setForm((f) => ({ ...f, [campo]: valor }))
    setErros((e) => {
      if (!(campo in e)) return e
      const { [campo as keyof ErrosGrupo]: _tirado, ...resto } = e
      return resto
    })
  }

  async function executar(acao: () => Promise<void>) {
    setOcupado(true)
    setFalha('')
    try {
      await acao()
    } catch (e) {
      setFalha(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    const encontrados = validarGrupo(form)
    setErros(encontrados)
    if (Object.keys(encontrados).length > 0) return
    void executar(() => onSalvar(dadosDe(form)))
  }

  const temBairros = (grupo?.bairros ?? 0) > 0

  return (
    <form onSubmit={enviar} noValidate style={{ display: 'contents' }}>
      <CamposGrupo form={form} erros={erros} onMudar={mudar} comAtivo={Boolean(grupo)} />

      {falha && (
        <p className={styles.erroGeral} role="alert">
          {falha}
        </p>
      )}

      <div className={styles.acoesDialogo}>
        {grupo && (
          <span className={styles.afastar}>
            {confirmando ? (
              <Button
                type="button"
                variante="perigo"
                tamanho="compacto"
                carregando={ocupado}
                onClick={() => void executar(onExcluir)}
              >
                Confirmar exclusão
              </Button>
            ) : (
              <Button
                type="button"
                variante="fantasma"
                tamanho="compacto"
                disabled={temBairros || ocupado}
                title={temBairros ? 'Mova os bairros deste grupo para outro antes de excluir.' : undefined}
                onClick={() => setConfirmando(true)}
              >
                Excluir grupo
              </Button>
            )}
          </span>
        )}
        <Button type="button" variante="contorno" tamanho="compacto" onClick={onFechar} disabled={ocupado}>
          Cancelar
        </Button>
        <Button type="submit" tamanho="compacto" carregando={ocupado}>
          {grupo ? 'Salvar grupo' : 'Criar grupo'}
        </Button>
      </div>
    </form>
  )
}
