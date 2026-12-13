import { html, type Mailable, type MailContent } from '@nestjs/mail';
import { layoutEmail } from './layout.js';
import { formatarReais, numeroPedido } from './formatacao.js';

export interface PedidoEmailData {
  numero: number;
  nomeCliente: string;
  tipoEntrega: 'RETIRADA' | 'ENTREGA';
  total: { toString(): string };
  itens: {
    productName: string;
    variantName: string | null;
    quantity: number;
    totalPrice: { toString(): string };
  }[];
  linkAcompanhamento: string;
  whatsappUrl?: string;
  nomeLoja?: string;
  /** Falso enquanto o pagamento está pendente: o texto vira "recebemos o seu pedido". */
  pagamentoConfirmado?: boolean;
}

export class PedidoConfirmadoMail implements Mailable<PedidoEmailData> {
  render(d: PedidoEmailData): MailContent {
    const entrega =
      d.tipoEntrega === 'RETIRADA'
        ? 'Retirada na loja. Avisamos por e-mail quando estiver pronto.'
        : 'Envio para o endereço informado. Avisamos por e-mail a cada etapa.';
    const linhas = d.itens.map(
      (i) =>
        html`<tr>
          <td style="padding:6px 0;">
            ${i.quantity}× ${i.productName}${i.variantName ? ` (${i.variantName})` : ''}
          </td>
          <td align="right" style="padding:6px 0;white-space:nowrap;">${formatarReais(i.totalPrice)}</td>
        </tr>`,
    );
    const pago = d.pagamentoConfirmado ?? true;
    return {
      subject: pago
        ? `Pedido ${numeroPedido(d.numero)} confirmado`
        : `Pedido ${numeroPedido(d.numero)} realizado com sucesso`,
      html: layoutEmail({
        titulo: pago
          ? `Recebemos o seu pedido, ${d.nomeCliente.split(' ')[0]}!`
          : `Pedido realizado, ${d.nomeCliente.split(' ')[0]}!`,
        conteudo: html`<p>
            ${pago
              ? html`O pagamento do pedido <strong>${numeroPedido(d.numero)}</strong> foi confirmado.`
              : html`O seu pedido <strong>${numeroPedido(d.numero)}</strong> foi realizado com sucesso! Use o botão abaixo para acompanhar.`}
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eeeeee;">
            ${linhas}
            <tr>
              <td style="padding:10px 0 0;border-top:1px solid #eeeeee;"><strong>Total</strong></td>
              <td align="right" style="padding:10px 0 0;border-top:1px solid #eeeeee;"><strong>${formatarReais(d.total)}</strong></td>
            </tr>
          </table>
          <p>${entrega}</p>`,
        botao: { texto: 'Acompanhar pedido', url: d.linkAcompanhamento },
        whatsappUrl: d.whatsappUrl,
        nomeLoja: d.nomeLoja,
      }),
    };
  }
}
