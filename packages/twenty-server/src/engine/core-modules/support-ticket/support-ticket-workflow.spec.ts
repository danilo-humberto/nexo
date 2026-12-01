import { BadRequestException, ForbiddenException } from '@nestjs/common';

import {
  SupportTicketStatus,
  SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import {
  assertSupportTicketIsMutable,
  getNextSupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket-workflow';

const { OPEN, IN_PROGRESS, WAITING_FOR_REQUESTER, RESOLVED, CLOSED } =
  SupportTicketStatus;
const { START, WAIT_FOR_REQUESTER, RESOLVE, CLOSE, REOPEN } =
  SupportTicketTransition;
const team = { canAttend: true, isRequester: false };
const requester = { canAttend: false, isRequester: true };

describe('support ticket workflow', () => {
  it.each([
    [OPEN, START, team, IN_PROGRESS],
    [IN_PROGRESS, WAIT_FOR_REQUESTER, team, WAITING_FOR_REQUESTER],
    [WAITING_FOR_REQUESTER, RESOLVE, team, RESOLVED],
    [RESOLVED, CLOSE, team, CLOSED],
    [RESOLVED, CLOSE, requester, CLOSED],
    [RESOLVED, REOPEN, requester, IN_PROGRESS],
  ])('transitions from %s with %s', (status, action, access, expected) => {
    expect(getNextSupportTicketStatus(status, action, access)).toBe(expected);
  });

  it.each([START, WAIT_FOR_REQUESTER, RESOLVE])(
    'denies %s to requester outside the team',
    (action) => {
      expect(() => getNextSupportTicketStatus(OPEN, action, requester)).toThrow(
        ForbiddenException,
      );
    },
  );

  it('reserves reopening for the requester', () => {
    expect(() => getNextSupportTicketStatus(RESOLVED, REOPEN, team)).toThrow(
      ForbiddenException,
    );
    expect(() => getNextSupportTicketStatus(OPEN, REOPEN, requester)).toThrow(
      BadRequestException,
    );
  });

  it.each(Object.values(SupportTicketTransition))(
    'cannot apply %s when closed',
    (action) => {
      expect(() =>
        getNextSupportTicketStatus(CLOSED, action, {
          canAttend: true,
          isRequester: true,
        }),
      ).toThrow(BadRequestException);
    },
  );

  it('requires resolution before closing and rejects other changes after closure', () => {
    expect(() => getNextSupportTicketStatus(IN_PROGRESS, CLOSE, team)).toThrow(
      BadRequestException,
    );
    expect(() => assertSupportTicketIsMutable(CLOSED)).toThrow(
      BadRequestException,
    );
  });
});
