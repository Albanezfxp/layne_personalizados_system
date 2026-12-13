import { useEffect, useState } from 'react'
import { api } from '../../lib/api'

/* Bairros atendidos e frete: a tabela vive no backend (shipping-zones/area-entrega.ts). */

export interface BairroAtendido {
  cidade: string
  bairro: string
  valor: string
  aConfirmar?: boolean
}

export interface EstadoAreaEntrega {
  areas: BairroAtendido[]
  carregando: boolean
  erro: boolean
  recarregar: () => void
}

export function useAreaEntrega(ligado: boolean): EstadoAreaEntrega {
  const [areas, setAreas] = useState<BairroAtendido[]>([])
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const falta = areas.length === 0

  useEffect(() => {
    if (!ligado || !falta) return
    let ativo = true
    api<BairroAtendido[]>('/shipping-zones/area-entrega')
      .then((dados) => {
        if (!ativo) return
        setAreas(dados)
        setErro(false)
      })
      .catch(() => ativo && setErro(true))
    return () => {
      ativo = false
    }
  }, [ligado, falta, tentativa])

  return {
    areas,
    carregando: ligado && falta && !erro,
    erro,
    recarregar: () => {
      setErro(false)
      setTentativa((n) => n + 1)
    },
  }
}

/** Compara nomes sem acento, caixa nem espaços extras (o CEP devolve grafias variadas). */
export function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function buscarBairro(areas: BairroAtendido[], cidade: string, bairro: string): BairroAtendido | undefined {
  const c = normalizarNome(cidade)
  const b = normalizarNome(bairro)
  return areas.find((a) => normalizarNome(a.cidade) === c && normalizarNome(a.bairro) === b)
}
