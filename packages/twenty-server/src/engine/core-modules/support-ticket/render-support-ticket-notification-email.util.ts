import { escapeHtml } from 'src/engine/core-modules/emailing-domain/utils/escape-html.util';

const copyByKind = {
  opening: {
    title: 'Seu chamado foi aberto',
    lead: 'Recebemos seu chamado sobre',
    instruction: 'Você pode acompanhar o andamento pelo botão abaixo.',
  },
  reply: {
    title: 'A equipe respondeu ao seu chamado',
    lead: 'Há uma nova resposta no chamado sobre',
    instruction: 'Abra o chamado para ler a mensagem e responder à equipe.',
  },
  status: {
    title: 'Seu chamado mudou de status',
    lead: 'Atualizamos o status do chamado sobre',
    instruction:
      'Veja o novo status abaixo e acompanhe o histórico do chamado.',
  },
};

type SupportTicketNotificationEmail = {
  kind: keyof typeof copyByKind;
  subject: string;
  protocol: string;
  status: string;
  trackingUrl: string;
  serverUrl: string;
};

export const renderSupportTicketNotificationEmail = ({
  kind,
  subject,
  protocol,
  status,
  trackingUrl,
  serverUrl,
}: SupportTicketNotificationEmail): string => {
  const { title, lead, instruction } = copyByKind[kind];
  const logoUrl = new URL('/images/branding/nexo-mark.png', serverUrl);

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0;background-color:#edf2f2;color:#172b30;font-family:Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#edf2f2">
    <tr>
      <td align="center" style="padding:32px 12px">
        <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-top:5px solid #176c65;border-radius:15px">
          <tr>
            <td align="center" style="padding:32px 24px 38px">
              <p style="margin:0 0 24px;font-size:23px;font-weight:700">
                <img src="${escapeHtml(logoUrl.href)}" alt="" width="28" height="28" style="vertical-align:middle;border:0">&nbsp; Nexo
              </p>
              <h1 style="margin:0;font-size:32px;line-height:1.2">${title}</h1>
              <p style="margin:14px 0 22px;font-size:16px;line-height:1.5;color:#43585c">
                ${lead} <strong style="overflow-wrap:anywhere;word-break:break-word">${escapeHtml(subject)}</strong>.
                ${instruction}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#eef6f5;border-radius:8px">
                <tr>
                  <td align="center" width="65%" style="padding:14px 8px;color:#4c6669;font-size:13px;line-height:1.5">
                    Protocolo<br>
                    <strong style="color:#172b30;font-size:14px;overflow-wrap:anywhere;word-break:break-all">${escapeHtml(protocol)}</strong>
                  </td>
                  <td align="center" width="35%" style="padding:14px 8px;color:#4c6669;font-size:13px;line-height:1.5">
                    Status<br>
                    <strong style="color:#172b30;font-size:16px">${escapeHtml(status)}</strong>
                  </td>
                </tr>
              </table>
              <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:24px auto 0">
                <tr>
                  <td align="center" bgcolor="#07635c" style="border-radius:7px;mso-padding-alt:13px 19px">
                    <a href="${escapeHtml(trackingUrl)}" style="display:inline-block;padding:13px 19px;color:#ffffff;text-decoration:none;font-size:16px;font-weight:700;line-height:1.5">Acompanhar chamado &nbsp; &rarr;</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
};
