import { useEffect, useState } from 'react'
import { obterUrlArte } from './baixarArte'

/** URL temporária de um arquivo de arte (painel). `falhou` distingue "carregando" de "não veio". */
export function useUrlArte(arteId: string | undefined): { url: string | null; falhou: boolean } {
  const [estado, setEstado] = useState<{ id: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!arteId) return
    let ativo = true
    obterUrlArte(arteId)
      .then((url) => ativo && setEstado({ id: arteId, url }))
      .catch(() => ativo && setEstado({ id: arteId, url: null }))
    return () => {
      ativo = false
    }
  }, [arteId])

  const atual = estado && estado.id === arteId ? estado : null
  return { url: atual?.url ?? null, falhou: atual !== null && atual.url === null }
}
