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

export const teamNotices = {
  opening: 'Novo chamado no seu setor',
  forwarded: 'Novo chamado encaminhado ao seu setor',
  reply: 'O solicitante enviou uma mensagem',
  reopened: 'O solicitante reabriu o chamado',
  closed: 'O solicitante fechou o chamado',
} as const;

export type TeamUpdate = keyof typeof teamNotices;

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
  teamUpdate,
  unassignedReply = false,
  openingDetails = '',
  replyAuthor,
  ...details
}: {
  event: NotificationEvent;
  teamUpdate?: TeamUpdate;
  unassignedReply?: boolean;
  openingDetails?: string;
  replyAuthor?: string;
  subject: string;
  protocol: string;
  status: string;
  trackingUrl: string;
  trackingNotice?: string;
  serverUrl: string;
}) => {
  const illustration = teamUpdate ?? getUpdate(event);
  const [title, lead, instruction] = updates[illustration];
  const sectorNotice = teamUpdate === 'opening' || teamUpdate === 'forwarded';
  const teamLead = unassignedReply
    ? 'Há uma nova mensagem no chamado sem responsável sobre'
    : sectorNotice
      ? 'Seu setor recebeu um chamado sobre'
      : 'Você é responsável pelo chamado';

  return renderEmail(
    SupportTicketEmail({
      ...details,
      illustration,
      title: teamUpdate
        ? teamNotices[teamUpdate]
        : replyAuthor
          ? `${replyAuthor} respondeu ao seu chamado`
          : title,
      lead: teamUpdate ? teamLead : lead,
      instruction:
        sectorNotice || unassignedReply
          ? 'Abra o chamado para conferir os detalhes na fila do setor.'
          : teamUpdate === 'closed'
            ? 'Abra o chamado para consultar o histórico do atendimento.'
            : teamUpdate
              ? 'Abra o chamado para conferir a conversa e continuar o atendimento.'
              : openingDetails + instruction,
      waiting: event.status === SupportTicketStatus.WAITING_FOR_REQUESTER,
    }),
  );
};
