import { useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { CarregandoGota } from '../../../../components/ui/CarregandoGota'
import { Input } from '../../../../components/ui/Input'
import type { Configuracoes } from '../../../configuracoes/tipos'
import { useConfiguracoesPainel, type AlteracoesConfiguracoes } from '../../useConfiguracoesPainel'
import { mensagemDeErro } from './formularioGrupo'
import styles from './frete.module.css'

interface RetiradaLojaProps {
  onAvisar: (texto: string, tom?: 'success' | 'danger' | 'warning') => void
}

/**
 * Retirada na loja. Os dados são os da tela de Configurações (`/settings`): ligar ou desligar,
 * endereço e horário. Há uma só fonte, então o que se salva aqui aparece lá e no checkout.
 */
export function RetiradaLoja({ onAvisar }: RetiradaLojaProps) {
  const { dados, buscando, erro, recarregar, salvar } = useConfiguracoesPainel()

  if (dados) return <Formulario base={dados} salvar={salvar} onAvisar={onAvisar} />
  if (erro) {
    return (
      <section className={styles.estado} role="alert">
        <p>Não conseguimos carregar os dados da retirada.</p>
        <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
          Tentar de novo
        </Button>
      </section>
    )
  }
  return (
    <section className={styles.estado} aria-busy={buscando}>
      <CarregandoGota texto="Carregando a retirada" local="bloco" />
    </section>
  )
}

interface FormularioProps extends RetiradaLojaProps {
  base: Configuracoes
  salvar: (alteracoes: AlteracoesConfiguracoes) => Promise<Configuracoes>
}

function Formulario({ base, salvar, onAvisar }: FormularioProps) {
  const inicial = {
    ligada: base.allowPickup,
    endereco: base.pickupAddress ?? '',
    horario: base.pickupHours ?? '',
  }
  const [salvo, setSalvo] = useState(inicial)
  const [form, setForm] = useState(inicial)
  const [salvando, setSalvando] = useState(false)

  const sujo = form.ligada !== salvo.ligada || form.endereco.trim() !== salvo.endereco || form.horario.trim() !== salvo.horario
  const semEndereco = form.ligada && !form.endereco.trim()

  async function enviar() {
    setSalvando(true)
    try {
      const resposta = await salvar({
        allowPickup: form.ligada,
        pickupAddress: form.endereco.trim(),
        pickupHours: form.horario.trim(),
      })
      const novo = { ligada: resposta.allowPickup, endereco: resposta.pickupAddress ?? '', horario: resposta.pickupHours ?? '' }
      setSalvo(novo)
      setForm(novo)
      onAvisar('Retirada salva.')
    } catch (e) {
      onAvisar(mensagemDeErro(e), 'danger')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className={`${styles.card} ${styles.painel}`} aria-labelledby="titulo-retirada">
      <h2 id="titulo-retirada" className={styles.painelTitulo}>
        Retirada na loja
      </h2>

      <label className={styles.interruptor}>
        <input
          type="checkbox"
          role="switch"
          className={styles.chave}
          checked={form.ligada}
          onChange={(e) => setForm((f) => ({ ...f, ligada: e.target.checked }))}
        />
        <span className={styles.interruptorTexto}>
          <strong>Oferecer retirada no checkout</strong>
          <span>Sem frete. O cliente é avisado por e-mail quando o pedido fica pronto.</span>
        </span>
      </label>

      <Input
        rotulo="Endereço da loja"
        value={form.endereco}
        maxLength={240}
        placeholder="Rua, número, bairro e cidade"
        dica={semEndereco ? 'Sem o endereço, o cliente não sabe onde retirar.' : 'Aparece no e-mail de pedido pronto.'}
        onChange={(e) => setForm((f) => ({ ...f, endereco: e.target.value }))}
      />

      <Input
        rotulo="Dias e horário de retirada"
        value={form.horario}
        maxLength={120}
        placeholder="Ex.: segunda a sexta, das 9h às 18h"
        onChange={(e) => setForm((f) => ({ ...f, horario: e.target.value }))}
      />

      <div className={styles.rodapeForm}>
        <p className={styles.estadoSalvo} role="status">
          {sujo ? 'Alterações não salvas' : 'Tudo salvo'}
        </p>
        <Button tamanho="compacto" carregando={salvando} disabled={!sujo} onClick={() => void enviar()}>
          Salvar retirada
        </Button>
      </div>
    </section>
  )
}
