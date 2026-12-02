import {
  type SupportTicketAccess,
  type SupportTicketStatus,
} from '@/support-ticket/graphql/supportTickets';
import { getSupportTicketMoves } from '@/support-ticket/utils/getSupportTicketMoves';

const staff: SupportTicketAccess = {
  isAdmin: false,
  sectorId: 'sector',
  userId: 'staff',
};
const requester: SupportTicketAccess = {
  isAdmin: false,
  sectorId: 'different-sector',
  userId: 'requester',
};
const ticket = { sectorId: 'sector', requesterUserId: 'requester' };

describe('getSupportTicketMoves', () => {
  it.each<{
    status: SupportTicketStatus;
    destinations: string[];
  }>([
    {
      status: 'OPEN',
      destinations: ['IN_PROGRESS', 'WAITING_FOR_REQUESTER', 'RESOLVED'],
    },
    {
      status: 'IN_PROGRESS',
      destinations: ['WAITING_FOR_REQUESTER', 'RESOLVED'],
    },
    {
      status: 'WAITING_FOR_REQUESTER',
      destinations: ['IN_PROGRESS', 'RESOLVED'],
    },
    { status: 'RESOLVED', destinations: ['CLOSED'] },
    { status: 'CLOSED', destinations: [] },
  ])(
    'offers the sector team the allowed destinations from $status',
    ({ status, destinations }) => {
      expect(
        getSupportTicketMoves({ ...ticket, status }, staff).map(
          (move) => move.status,
        ),
      ).toEqual(destinations);
    },
  );

  it('allows the requester to close or reopen a resolved ticket', () => {
    expect(
      getSupportTicketMoves({ ...ticket, status: 'RESOLVED' }, requester),
    ).toEqual([
      { action: 'CLOSE', status: 'CLOSED' },
      { action: 'REOPEN', status: 'IN_PROGRESS' },
    ]);
  });

  it('preserves the requester actions when the requester also attends the sector', () => {
    expect(
      getSupportTicketMoves(
        { ...ticket, status: 'RESOLVED' },
        { ...requester, sectorId: 'sector' },
      ),
    ).toEqual([
      { action: 'CLOSE', status: 'CLOSED' },
      { action: 'REOPEN', status: 'IN_PROGRESS' },
    ]);
  });

  it('excludes team actions for a requester from another sector and all actions for an unrelated member', () => {
    expect(
      getSupportTicketMoves({ ...ticket, status: 'OPEN' }, requester),
    ).toEqual([]);
    expect(
      getSupportTicketMoves(
        { ...ticket, status: 'RESOLVED' },
        { ...requester, userId: 'unrelated' },
      ),
    ).toEqual([]);
  });

  it('allows an administrator to attend a different sector while reserving reopening for the requester', () => {
    const admin = { ...staff, isAdmin: true, sectorId: null };

    expect(
      getSupportTicketMoves({ ...ticket, status: 'OPEN' }, admin),
    ).toContainEqual({
      action: 'START',
      status: 'IN_PROGRESS',
    });
    expect(
      getSupportTicketMoves({ ...ticket, status: 'RESOLVED' }, admin),
    ).toEqual([{ action: 'CLOSE', status: 'CLOSED' }]);
  });
});
