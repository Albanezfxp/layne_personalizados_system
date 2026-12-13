import { html, type SafeHtml } from '@nestjs/mail';

interface LayoutProps {
  titulo: string;
  conteudo: SafeHtml;
  botao?: { texto: string; url: string };
  whatsappUrl?: string;
  /** Nome da loja no topo do e-mail (configurável no painel). */
  nomeLoja?: string;
}

/** Layout único dos e-mails: coluna estreita, mobile-first, CSS inline. */
export function layoutEmail({
  titulo,
  conteudo,
  botao,
  whatsappUrl,
  nomeLoja = 'Layne Personalizados',
}: LayoutProps): SafeHtml {
  return html`<!doctype html>
    <html lang="pt-BR">
      <body style="margin:0;padding:0;background:#f4f4f4;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td align="center" style="padding:24px 12px;">
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                style="max-width:520px;background:#ffffff;border-radius:12px;font-family:Arial,Helvetica,sans-serif;color:#222222;"
              >
                <tr>
                  <td style="padding:24px 24px 8px;font-size:14px;color:#d81b3f;font-weight:bold;">
                    ${nomeLoja}
                  </td>
                </tr>
                <tr>
                  <td style="padding:0 24px;">
                    <h1 style="font-size:22px;line-height:1.3;margin:8px 0 16px;">${titulo}</h1>
                    <div style="font-size:15px;line-height:1.5;">${conteudo}</div>
                  </td>
                </tr>
                ${botao
                  ? html`<tr>
                      <td style="padding:24px;">
                        <a
                          href="${botao.url}"
                          style="display:block;text-align:center;background:#d81b3f;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 16px;border-radius:8px;"
                          >${botao.texto}</a
                        >
                      </td>
                    </tr>`
                  : ''}
                <tr>
                  <td style="padding:8px 24px 24px;font-size:12px;color:#777777;line-height:1.5;">
                    ${whatsappUrl
                      ? html`Dúvidas? <a href="${whatsappUrl}" style="color:#d81b3f;">Fale com a gente pelo WhatsApp</a>.`
                      : 'Dúvidas? Responda este e-mail.'}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>`;
}
