import { registerEnumType } from '@nestjs/graphql';

export enum SupportTicketStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  WAITING_FOR_REQUESTER = 'WAITING_FOR_REQUESTER',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

export enum SupportTicketTransition {
  START = 'START',
  WAIT_FOR_REQUESTER = 'WAIT_FOR_REQUESTER',
  RESOLVE = 'RESOLVE',
  CLOSE = 'CLOSE',
  REOPEN = 'REOPEN',
}

export enum SupportTicketEventKind {
  OPENED = 'OPENED',
  REQUESTER_REPLIED = 'REQUESTER_REPLIED',
  TEAM_REPLIED = 'TEAM_REPLIED',
  STATUS_CHANGED = 'STATUS_CHANGED',
  FORWARDED = 'FORWARDED',
  ASSIGNED = 'ASSIGNED',
  UNASSIGNED = 'UNASSIGNED',
}

registerEnumType(SupportTicketStatus, { name: 'SupportTicketStatus' });
registerEnumType(SupportTicketTransition, { name: 'SupportTicketTransition' });
registerEnumType(SupportTicketEventKind, { name: 'SupportTicketEventKind' });
