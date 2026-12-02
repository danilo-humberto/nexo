import {
  type SupportTicket,
  type SupportTicketAccess,
  type SupportTicketAction,
  type SupportTicketStatus,
} from '@/support-ticket/graphql/supportTickets';

type SupportTicketMove = {
  action: SupportTicketAction;
  status: SupportTicketStatus;
};

export const getSupportTicketMoves = (
  ticket: Pick<SupportTicket, 'requesterUserId' | 'sectorId' | 'status'>,
  access: SupportTicketAccess,
): SupportTicketMove[] => {
  const canAttend = access.isAdmin || ticket.sectorId === access.sectorId;
  const isRequester = ticket.requesterUserId === access.userId;
  const moves: SupportTicketMove[] = [];

  if (
    canAttend &&
    (ticket.status === 'OPEN' || ticket.status === 'WAITING_FOR_REQUESTER')
  ) {
    moves.push({ action: 'START', status: 'IN_PROGRESS' });
  }
  if (
    canAttend &&
    (ticket.status === 'OPEN' || ticket.status === 'IN_PROGRESS')
  ) {
    moves.push({
      action: 'WAIT_FOR_REQUESTER',
      status: 'WAITING_FOR_REQUESTER',
    });
  }
  if (
    canAttend &&
    (ticket.status === 'OPEN' ||
      ticket.status === 'IN_PROGRESS' ||
      ticket.status === 'WAITING_FOR_REQUESTER')
  ) {
    moves.push({ action: 'RESOLVE', status: 'RESOLVED' });
  }
  if (ticket.status === 'RESOLVED' && (canAttend || isRequester)) {
    moves.push({ action: 'CLOSE', status: 'CLOSED' });
  }
  if (ticket.status === 'RESOLVED' && isRequester) {
    moves.push({ action: 'REOPEN', status: 'IN_PROGRESS' });
  }

  return moves;
};
