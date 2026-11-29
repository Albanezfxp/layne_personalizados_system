import { useEffect, useState } from 'react'
import { useVisivel } from '../../lib/useVisivel'
import { obterUrlArte } from './baixarArte'
import { urlMiniatura } from './cacheUrlMiniatura'

/**
 * URL temporária de um arquivo de arte (painel), entregue só quando o elemento que recebe `ref`
 * aparece na tela: a que veio no lote do painel ou, sem ela, uma pedida na hora.
 * `falhou` distingue "carregando" de "não veio".
 */
export function useUrlArte(arteId: string | undefined) {
  const { ref, visivel } = useVisivel()
  const [estado, setEstado] = useState<{ id: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!arteId || !visivel) return
    let ativo = true
    urlMiniatura(arteId, obterUrlArte)
      .then((url) => ativo && setEstado({ id: arteId, url }))
      .catch(() => ativo && setEstado({ id: arteId, url: null }))
    return () => {
      ativo = false
    }
  }, [arteId, visivel])

  const atual = estado && estado.id === arteId ? estado : null
  return { ref, url: atual?.url ?? null, falhou: atual !== null && atual.url === null }
}
