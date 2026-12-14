import { useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../../../components/ui/Button'
import { Select } from '../../../../components/ui/Select'
import { formatarPreco } from '../../../../utils/formatarPreco'
import { emCentavos, type BairroFrete, type DadosGrupo, type DestinoBairros, type GrupoFrete } from '../../useFretePainel'
import { CamposGrupo } from './CamposGrupo'
import { Dialogo } from './Dialogo'
import { dadosDe, formularioDe, mensagemDeErro, validarGrupo, type ErrosGrupo, type FormularioGrupo } from './formularioGrupo'
import styles from './frete.module.css'

interface DialogoMoverProps {
  aberto: boolean
  /** Os bairros selecionados na lista. */
  bairros: BairroFrete[]
  grupos: GrupoFrete[]
  onConfirmar: (destino: DestinoBairros) => Promise<void>
  onFechar: () => void
}

export function DialogoMover({ aberto, bairros, grupos, onConfirmar, onFechar }: DialogoMoverProps) {
  const n = bairros.length
  return (
    <Dialogo
      aberto={aberto}
      titulo={n === 1 ? 'Mover 1 bairro' : `Mover ${n} bairros`}
      apoio="Os bairros passam a cobrar o valor e o prazo do grupo de destino."
      onFechar={onFechar}
    >
      <CorpoMover bairros={bairros} grupos={grupos} onConfirmar={onConfirmar} onFechar={onFechar} />
    </Dialogo>
  )
}

type Modo = 'existente' | 'novo'

function CorpoMover({ bairros, grupos, onConfirmar, onFechar }: Omit<DialogoMoverProps, 'aberto'>) {
  const [modo, setModo] = useState<Modo>('existente')
  const [destino, setDestino] = useState('')
  const [erroDestino, setErroDestino] = useState('')
  const [form, setForm] = useState<FormularioGrupo>(() => formularioDe(null))
  const [erros, setErros] = useState<ErrosGrupo>({})
  const [falha, setFalha] = useState('')
  const [ocupado, setOcupado] = useState(false)

  // "Hoje estão em: Camboinha ao Poço (4), Depois do Poço (1)"
  const origem = useMemo(() => {
    const contagem = new Map<string, number>()
    for (const b of bairros) contagem.set(b.grupo, (contagem.get(b.grupo) ?? 0) + 1)
    return [...contagem].map(([nome, qtd]) => `${nome} (${qtd})`).join(', ')
  }, [bairros])

  function mudar<K extends keyof FormularioGrupo>(campo: K, valor: FormularioGrupo[K]) {
    setForm((f) => ({ ...f, [campo]: valor }))
    setErros((e) => {
      if (!(campo in e)) return e
      const { [campo as keyof ErrosGrupo]: _tirado, ...resto } = e
      return resto
    })
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    let alvo: DestinoBairros
    if (modo === 'existente') {
      if (!destino) {
        setErroDestino('Escolha o grupo de destino.')
        return
      }
      alvo = { zoneId: destino }
    } else {
      const encontrados = validarGrupo(form)
      setErros(encontrados)
      if (Object.keys(encontrados).length > 0) return
      alvo = { newZone: { ...dadosDe(form), active: true } satisfies DadosGrupo }
    }
    setOcupado(true)
    setFalha('')
    try {
      await onConfirmar(alvo)
    } catch (err) {
      setFalha(mensagemDeErro(err))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form onSubmit={enviar} noValidate style={{ display: 'contents' }}>
      <p className={styles.painelApoio}>
        Hoje estão em: <strong>{origem}</strong>
      </p>

      <div className={styles.opcoesDestino} role="group" aria-label="Destino">
        <button type="button" className={styles.opcaoDestino} aria-pressed={modo === 'existente'} onClick={() => setModo('existente')}>
          Grupo que já existe
        </button>
        <button type="button" className={styles.opcaoDestino} aria-pressed={modo === 'novo'} onClick={() => setModo('novo')}>
          Grupo novo
        </button>
      </div>

      {modo === 'existente' ? (
        <Select
          rotulo="Grupo de destino"
          obrigatorio
          placeholder="Escolha o grupo"
          erro={erroDestino || undefined}
          value={destino}
          onChange={(e) => {
            setDestino(e.target.value)
            setErroDestino('')
          }}
        >
          {grupos.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nome} · {formatarPreco(emCentavos(g.valor))}
            </option>
          ))}
        </Select>
      ) : (
        <CamposGrupo form={form} erros={erros} onMudar={mudar} />
      )}

      {falha && (
        <p className={styles.erroGeral} role="alert">
          {falha}
        </p>
      )}

      <div className={styles.acoesDialogo}>
        <Button type="button" variante="contorno" tamanho="compacto" onClick={onFechar} disabled={ocupado}>
          Cancelar
        </Button>
        <Button type="submit" tamanho="compacto" carregando={ocupado}>
          {modo === 'novo' ? 'Criar grupo e mover' : 'Mover bairros'}
        </Button>
      </div>
    </form>
  )
}
