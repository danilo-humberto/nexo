import { BadRequestException, ForbiddenException } from '@nestjs/common';

import {
  SupportTicketStatus,
  SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';

const { OPEN, IN_PROGRESS, WAITING_FOR_REQUESTER, RESOLVED, CLOSED } =
  SupportTicketStatus;

const transitions: Record<
  SupportTicketTransition,
  { from: SupportTicketStatus[]; to: SupportTicketStatus }
> = {
  [SupportTicketTransition.START]: {
    from: [OPEN, WAITING_FOR_REQUESTER],
    to: IN_PROGRESS,
  },
  [SupportTicketTransition.WAIT_FOR_REQUESTER]: {
    from: [OPEN, IN_PROGRESS],
    to: WAITING_FOR_REQUESTER,
  },
  [SupportTicketTransition.RESOLVE]: {
    from: [OPEN, IN_PROGRESS, WAITING_FOR_REQUESTER],
    to: RESOLVED,
  },
  [SupportTicketTransition.CLOSE]: { from: [RESOLVED], to: CLOSED },
  [SupportTicketTransition.REOPEN]: { from: [RESOLVED], to: IN_PROGRESS },
};

export const getNextSupportTicketStatus = (
  status: SupportTicketStatus,
  action: SupportTicketTransition,
  access: { canAttend: boolean; isRequester: boolean },
) => {
  const allowed =
    action === SupportTicketTransition.REOPEN
      ? access.isRequester
      : access.canAttend ||
        (action === SupportTicketTransition.CLOSE && access.isRequester);

  if (!allowed) {
    throw new ForbiddenException(
      'You cannot perform this support ticket action.',
    );
  }

  const transition = transitions[action];

  if (!transition.from.includes(status)) {
    throw new BadRequestException(
      'This action is unavailable in the current ticket status.',
    );
  }

  return transition.to;
};

export const assertSupportTicketIsMutable = (status: SupportTicketStatus) => {
  if (status === CLOSED) {
    throw new BadRequestException('Closed support tickets cannot be changed.');
  }
};
