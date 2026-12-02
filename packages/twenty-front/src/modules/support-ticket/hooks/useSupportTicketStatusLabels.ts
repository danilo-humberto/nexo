import { useLingui } from '@lingui/react/macro';
import { type TagColor } from 'twenty-ui/primitives/data-display';

import { type SupportTicketStatus } from '@/support-ticket/graphql/supportTickets';

export const SUPPORT_TICKET_STATUS_COLORS: Record<
  SupportTicketStatus,
  TagColor
> = {
  OPEN: 'blue',
  IN_PROGRESS: 'purple',
  WAITING_FOR_REQUESTER: 'orange',
  RESOLVED: 'green',
  CLOSED: 'gray',
};

export const useSupportTicketStatusLabels = (): Record<
  SupportTicketStatus,
  string
> => {
  const { t } = useLingui();

  return {
    OPEN: t`Aberto`,
    IN_PROGRESS: t`Em atendimento`,
    WAITING_FOR_REQUESTER: t`Aguardando solicitante`,
    RESOLVED: t`Resolvido`,
    CLOSED: t`Fechado`,
  };
};
