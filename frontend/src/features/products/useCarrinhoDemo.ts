import type { ArteEnviada } from '../cart/tipos'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CorProduto, Produto } from '../../types/produto'
import { useCarrinho } from '../cart/useCarrinho'
import { nomeCompleto } from './catalogo'

export interface Aviso {
  id: number
  texto: string
  /** Tom do alerta; padrão "success". */
  tom?: 'neutral' | 'info' | 'success' | 'warning' | 'danger'
  /** Ação opcional no aviso (ex.: "Ver sacola", "Desfazer"). */
  acao?: { rotulo: string; executar: () => void }
}

/** Detalhes da arte enviados pela página do produto. */
export interface ExtrasPersonalizacao {
  observacoes: string
  arte?: ArteEnviada
  designJson?: unknown
}

/** Aviso flutuante com id crescente (a key reinicia a animação) e sumiço automático. */
export function useAviso(duracao = 3500) {
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const proximoId = useRef(0)

  useEffect(() => {
    if (!aviso) return
    const timer = window.setTimeout(() => setAviso(null), aviso.acao ? duracao + 2000 : duracao)
    return () => window.clearTimeout(timer)
  }, [aviso, duracao])

  const avisar = useCallback((texto: string, acao?: Aviso['acao'], tom?: Aviso['tom']) => {
    proximoId.current += 1
    setAviso({ id: proximoId.current, texto, acao, tom })
  }, [])

  const fechar = useCallback(() => setAviso(null), [])

  return { aviso, avisar, fechar }
}

/**
 * Ponte entre as páginas do catálogo/produto e o carrinho real (CarrinhoContext).
 * Mantém a mesma assinatura usada pelas propostas de layout.
 */
export function useCarrinhoDemo() {
  const carrinho = useCarrinho()
  const navigate = useNavigate()
  const { aviso, avisar } = useAviso()

  /**
   * `detalhe` descreve a personalização no aviso, ex.: "com 2 textos e 1 imagem".
   * `variacao` é a opção escolhida (ex.: "iPhone 15"); sem ela, produtos que exigem variação
   * abrem a página do produto em vez de irem para a sacola (atalho do card, propostas).
   */
  function adicionarAoCarrinho(
    produto: Produto,
    cor?: CorProduto,
    unidades = 1,
    detalhe?: string,
    extras?: ExtrasPersonalizacao,
    variacao?: string,
  ) {
    const corEscolhida = cor ?? produto.cores[0]
    if (produto.variacao && !variacao) {
      navigate(`/produto/${produto.id}?cor=${corEscolhida.id}`)
      return
    }
    const personalizacao =
      detalhe || extras
        ? {
            resumo: detalhe ?? '',
            observacoes: extras?.observacoes.trim() ?? '',
            ...(extras?.arte && { arte: extras.arte, designJson: extras.designJson }),
          }
        : null
    carrinho.adicionar(produto, corEscolhida, unidades, personalizacao, variacao ?? null)

    const detalhes = [cor && produto.cores.length > 1 ? cor.nome.toLowerCase() : '', variacao ?? ''].filter(Boolean)
    const detalheCor = detalhes.length > 0 ? ` (${detalhes.join(', ')})` : ''
    const prefixo = unidades > 1 ? `${unidades}× ` : ''
    const extra = detalhe ? ` ${detalhe}` : ''
    avisar(`${prefixo}${nomeCompleto(produto)}${detalheCor}${extra} ${unidades > 1 ? 'foram' : 'foi'} para a sacola.`, {
      rotulo: 'Ver sacola',
      executar: () => navigate('/carrinho'),
    })
  }

  function personalizar(produto: Produto, texto?: string, comImagem = false) {
    const partes = [texto?.trim() ? `“${texto.trim()}”` : '', comImagem ? 'a sua imagem' : ''].filter(Boolean)
    const detalhe = partes.length > 0 ? ` com ${partes.join(' e ')}` : ''
    avisar(`Editor 2D em breve: ${nomeCompleto(produto)}${detalhe}.`)
  }

  function abrirCarrinho() {
    navigate('/carrinho')
  }

  return { quantidade: carrinho.quantidade, aviso, avisar, adicionarAoCarrinho, personalizar, abrirCarrinho }
}
