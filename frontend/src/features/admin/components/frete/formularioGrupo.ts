import { ErroApi } from '../../../../lib/api'
import type { DadosGrupo, GrupoFrete } from '../../useFretePainel'

/** O que o formulário edita: valor e prazo ficam como o usuário digitou até a hora de salvar. */
export interface FormularioGrupo {
  nome: string
  valor: string
  prazo: string
  aConfirmar: boolean
  ativo: boolean
}

export type ErrosGrupo = Partial<Record<'nome' | 'valor' | 'prazo', string>>

export const PRAZO_MAXIMO_DIAS = 60

/** Grupo novo: valor ainda por confirmar até a Layne dizer o contrário. */
export function formularioDe(grupo?: GrupoFrete | null): FormularioGrupo {
  if (!grupo) return { nome: '', valor: '', prazo: '', aConfirmar: false, ativo: true }
  return {
    nome: grupo.nome,
    valor: Number(grupo.valor).toFixed(2).replace('.', ','),
    prazo: grupo.prazoDias === null ? '' : String(grupo.prazoDias),
    aConfirmar: grupo.aConfirmar,
    ativo: grupo.ativo,
  }
}

/** "6,5", "6.50" e "R$ 6,50" viram 6.5; qualquer outra coisa vira `null`. */
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/R\$/gi, '').trim()
  if (!/^\d+([.,]\d{1,2})?$/.test(limpo)) return null
  return Number(limpo.replace(',', '.'))
}

export function validarGrupo(f: FormularioGrupo): ErrosGrupo {
  const erros: ErrosGrupo = {}
  if (!f.nome.trim()) erros.nome = 'Dê um nome ao grupo.'
  else if (f.nome.trim().length > 60) erros.nome = 'Use até 60 caracteres.'

  if (!f.valor.trim()) erros.valor = 'Informe o valor do frete.'
  else if (lerValor(f.valor) === null) erros.valor = 'Use só números, como 6,50.'

  if (f.prazo.trim()) {
    const dias = Number(f.prazo)
    if (!Number.isInteger(dias) || dias < 0 || dias > PRAZO_MAXIMO_DIAS) {
      erros.prazo = `Informe de 0 a ${PRAZO_MAXIMO_DIAS} dias.`
    }
  }
  return erros
}

/** Só chamar depois de `validarGrupo` sem erros. */
export function dadosDe(f: FormularioGrupo): DadosGrupo {
  return {
    name: f.nome.trim(),
    fee: (lerValor(f.valor) ?? 0).toFixed(2),
    estimatedDays: f.prazo.trim() ? Number(f.prazo) : null,
    aConfirmar: f.aConfirmar,
    active: f.ativo,
  }
}

/** O que mostrar quando salvar falha: a mensagem da API, ou um aviso de conexão. */
export const mensagemDeErro = (e: unknown) =>
  e instanceof ErroApi ? e.message : 'Não foi possível salvar. Confira a conexão e tente de novo.'
