import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import { assinarCache, lerCache, observarInvalidacao, revalidar } from './cacheDados'

type Situacao = 'buscando' | 'ok' | 'erro'

/** Busca e guarda, repetindo se uma alteração chegar enquanto a resposta vem. */
async function buscarEGuardar(chave: string, buscar: () => Promise<unknown>, vale: () => boolean) {
  let resultado = await revalidar(chave, buscar)
  while (vale() && resultado === 'repetir') resultado = await revalidar(chave, buscar)
}

/**
 * Mostra na hora o que está guardado para a `chave` e busca de novo sempre que a tela entra,
 * a chave muda ou `recarregar` é chamado. Se a busca falhar, o guardado continua em `dados`.
 */
export function useDadosEmCache<T>(chave: string | undefined, buscar: () => Promise<T>) {
  const dados = useSyncExternalStore(assinarCache, () => (chave ? lerCache<T>(chave) : undefined))
  const [estado, setEstado] = useState<{ chave: string | undefined; tentativa: number; situacao: Situacao }>({
    chave,
    tentativa: 0,
    situacao: 'buscando',
  })
  // Chave nova recomeça já neste desenho, sem passar a situação da anterior.
  if (estado.chave !== chave) setEstado({ chave, tentativa: 0, situacao: 'buscando' })
  const { tentativa } = estado
  const buscarAtual = useEffectEvent(buscar)

  const recarregar = useCallback(() => {
    setEstado((e) => ({ ...e, tentativa: e.tentativa + 1, situacao: 'buscando' }))
  }, [])

  useEffect(() => {
    if (!chave) return
    let ativo = true
    const terminar = (situacao: Situacao) => {
      if (ativo) setEstado((e) => (e.chave === chave ? { ...e, situacao } : e))
    }
    buscarEGuardar(chave, () => buscarAtual(), () => ativo).then(
      () => terminar('ok'),
      () => terminar('erro'),
    )
    return () => {
      ativo = false
    }
  }, [chave, tentativa])

  useEffect(() => {
    if (!chave) return
    let ativo = true
    // Em segundo plano, só o aviso de erro muda: uma busca com indicador em andamento segue igual.
    const trocar = (de: Situacao, para: Situacao) => {
      if (ativo) setEstado((e) => (e.chave === chave && e.situacao === de ? { ...e, situacao: para } : e))
    }
    const parar = observarInvalidacao(chave, {
      recarregar,
      emSegundoPlano: () => {
        buscarEGuardar(chave, () => buscarAtual(), () => ativo).then(
          () => trocar('erro', 'ok'),
          () => trocar('ok', 'erro'),
        )
      },
    })
    return () => {
      ativo = false
      parar()
    }
  }, [chave, recarregar])

  return {
    dados,
    buscando: Boolean(chave) && estado.situacao === 'buscando',
    erro: estado.situacao === 'erro',
    /** Ainda na busca feita quando a tela (ou a chave) entrou. */
    primeiraTentativa: tentativa === 0,
    recarregar,
  }
}
