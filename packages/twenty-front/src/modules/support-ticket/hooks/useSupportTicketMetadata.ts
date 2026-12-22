import { useLingui } from '@lingui/react/macro';
import { doNotTranslate } from 'twenty-shared/i18n';

import { type SupportTicket } from '@/support-ticket/graphql/supportTickets';

export const useSupportTicketMetadata = () => {
  const { i18n, t } = useLingui();
  const date = new Intl.DateTimeFormat(i18n.locale, {
    dateStyle: 'short',
    timeZone: doNotTranslate('UTC'),
  });
  const dateTime = new Intl.DateTimeFormat(i18n.locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  return (ticket: SupportTicket) => [
    {
      label: t`Aberto por`,
      value:
        ticket.requesterUserId === null
          ? ticket.requesterName || ticket.requesterEmail || t`Usuário externo`
          : ticket.requesterName || t`Usuário indisponível`,
    },
    {
      label: t`Data de abertura`,
      value: dateTime.format(new Date(ticket.createdAt)),
    },
    {
      label: t`Vencimento`,
      value: ticket.dueDate
        ? date.format(new Date(ticket.dueDate))
        : t`Sem vencimento`,
    },
    {
      label: t`Responsáveis`,
      value:
        ticket.assigneeNames.length > 0
          ? ticket.assigneeNames
              .map((name) => name || t`Membro do setor`)
              .join(', ')
          : t`Não atribuído`,
    },
  ];
};
