import { renderEmail, SupportTicketEmail } from 'twenty-emails';

import { type SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';

type NotificationEvent = Pick<
  SupportTicketEventEntity,
  'kind' | 'status' | 'previousStatus'
>;

const updates = {
  opening: [
    'Seu chamado foi aberto',
    'Recebemos seu chamado sobre',
    'Acompanhe o andamento pelo botão abaixo.',
  ],
  reply: [
    'A equipe respondeu ao seu chamado',
    'Há uma nova mensagem sobre',
    'Abra o chamado para ler e responder.',
  ],
  forwarded: [
    'Seu chamado foi encaminhado',
    'Outro setor recebeu seu chamado sobre',
    'O protocolo continua o mesmo.',
  ],
  progress: [
    'O atendimento começou',
    'A equipe iniciou o atendimento sobre',
    'Acompanhe as novidades pelo botão abaixo.',
  ],
  resumed: [
    'O atendimento foi retomado',
    'A equipe voltou a atender seu chamado sobre',
    'Confira o histórico da conversa.',
  ],
  reopened: [
    'Seu chamado foi reaberto',
    'A equipe vai revisar seu chamado sobre',
    'Você pode acrescentar informações ao chamado.',
  ],
  waiting: [
    'A equipe aguarda sua resposta',
    'Precisamos de mais informações sobre',
    'Abra o chamado para responder à equipe.',
  ],
  resolved: [
    'Seu chamado foi resolvido',
    'A equipe registrou uma solução para',
    'Confira a solução e confirme o fechamento ou reabra o chamado.',
  ],
  closed: [
    'Seu chamado foi fechado',
    'Encerramos o atendimento sobre',
    'O histórico continua disponível para consulta.',
  ],
} as const;

const getUpdate = ({ kind, status, previousStatus }: NotificationEvent) => {
  if (kind === SupportTicketEventKind.TEAM_REPLIED) {
    return 'reply';
  }
  if (kind === SupportTicketEventKind.FORWARDED) {
    return 'forwarded';
  }

  switch (status) {
    case SupportTicketStatus.OPEN:
      return 'opening';
    case SupportTicketStatus.WAITING_FOR_REQUESTER:
      return 'waiting';
    case SupportTicketStatus.RESOLVED:
      return 'resolved';
    case SupportTicketStatus.CLOSED:
      return 'closed';
    case SupportTicketStatus.IN_PROGRESS:
      if (previousStatus === SupportTicketStatus.RESOLVED) {
        return 'reopened';
      }
      if (previousStatus === SupportTicketStatus.WAITING_FOR_REQUESTER) {
        return 'resumed';
      }
      return 'progress';
  }
};

export const renderSupportTicketNotificationEmail = ({
  event,
  ...details
}: {
  event: NotificationEvent;
  subject: string;
  protocol: string;
  status: string;
  trackingUrl: string;
  serverUrl: string;
}) => {
  const illustration = getUpdate(event);
  const [title, lead, instruction] = updates[illustration];

  return renderEmail(
    SupportTicketEmail({
      ...details,
      illustration,
      title,
      lead,
      instruction,
      waiting: event.status === SupportTicketStatus.WAITING_FOR_REQUESTER,
    }),
  );
};
