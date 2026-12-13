import { html, type Mailable, type MailContent } from '@nestjs/mail';
import { layoutEmail } from './layout.js';
import { numeroPedido } from './formatacao.js';

export type StatusEmail = 'EM_PRODUCAO' | 'PRONTO' | 'ENTREGUE';

/** Status que geram e-mail para o cliente. */
export const STATUS_COM_EMAIL: readonly string[] = [
  'EM_PRODUCAO',
  'PRONTO',
  'ENTREGUE',
];

export interface StatusAlteradoData {
  numero: number;
  nomeCliente: string;
  status: StatusEmail;
  tipoEntrega: 'RETIRADA' | 'ENTREGA';
  linkAcompanhamento: string;
  whatsappUrl?: string;
  nomeLoja?: string;
  /** Onde e quando retirar; sem isto, o e-mail manda perguntar pelo WhatsApp. */
  retirada?: { endereco?: string | null; horario?: string | null };
}

function temDadosDeRetirada(d: StatusAlteradoData): boolean {
  return !!(d.retirada?.endereco || d.retirada?.horario);
}

function textos(d: StatusAlteradoData): {
  assunto: string;
  titulo: string;
  corpo: string;
} {
  const n = numeroPedido(d.numero);
  switch (d.status) {
    case 'EM_PRODUCAO':
      return {
        assunto: `Pedido ${n} entrou em produção`,
        titulo: 'Seu pedido entrou em produção',
        corpo:
          'Já estamos preparando o seu pedido. Avisamos de novo quando ficar pronto.',
      };
    case 'PRONTO':
      return d.tipoEntrega === 'RETIRADA'
        ? {
            assunto: `Pedido ${n} está pronto para retirada`,
            titulo: 'Seu pedido está pronto para retirada',
            corpo: temDadosDeRetirada(d)
              ? 'Você já pode retirar o pedido na loja.'
              : 'Você já pode retirar o pedido na loja. Se tiver dúvida sobre endereço ou horário, fale com a gente pelo WhatsApp.',
          }
        : {
            assunto: `Pedido ${n} está pronto`,
            titulo: 'Seu pedido está pronto',
            corpo:
              'O pedido está pronto e será enviado para o endereço informado.',
          };
    case 'ENTREGUE':
      return {
        assunto: `Pedido ${n} entregue`,
        titulo: 'Pedido entregue, obrigado!',
        corpo:
          'Seu pedido foi entregue. Esperamos que você goste! Foi um prazer atender você.',
      };
  }
}

export class StatusAlteradoMail implements Mailable<StatusAlteradoData> {
  render(d: StatusAlteradoData): MailContent {
    const t = textos(d);
    return {
      subject: t.assunto,
      html: layoutEmail({
        titulo: t.titulo,
        conteudo: html`<p>Olá, ${d.nomeCliente.split(' ')[0]}!</p>
          <p>${t.corpo}</p>
          ${d.status === 'PRONTO' && d.tipoEntrega === 'RETIRADA' && temDadosDeRetirada(d)
            ? html`<p style="background:#f5f5f7;border-radius:8px;padding:12px 14px;">
                ${d.retirada?.endereco ? html`<strong>Onde:</strong> ${d.retirada.endereco}<br />` : ''}
                ${d.retirada?.horario ? html`<strong>Quando:</strong> ${d.retirada.horario}` : ''}
              </p>`
            : ''}
          <p>Pedido <strong>${numeroPedido(d.numero)}</strong></p>`,
        botao: { texto: 'Acompanhar pedido', url: d.linkAcompanhamento },
        whatsappUrl: d.whatsappUrl,
        nomeLoja: d.nomeLoja,
      }),
    };
  }
}
