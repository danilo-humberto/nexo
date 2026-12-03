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

export enum SupportTicketSort {
  UPDATED_DESC = 'UPDATED_DESC',
  UPDATED_ASC = 'UPDATED_ASC',
  SUBJECT_ASC = 'SUBJECT_ASC',
  SUBJECT_DESC = 'SUBJECT_DESC',
}

export enum SupportTicketEventKind {
  OPENED = 'OPENED',
  REQUESTER_REPLIED = 'REQUESTER_REPLIED',
  TEAM_REPLIED = 'TEAM_REPLIED',
  STATUS_CHANGED = 'STATUS_CHANGED',
  FORWARDED = 'FORWARDED',
  ASSIGNED = 'ASSIGNED',
  UNASSIGNED = 'UNASSIGNED',
  DUE_DATE_CHANGED = 'DUE_DATE_CHANGED',
}

registerEnumType(SupportTicketStatus, { name: 'SupportTicketStatus' });
registerEnumType(SupportTicketSort, { name: 'SupportTicketSort' });
registerEnumType(SupportTicketTransition, { name: 'SupportTicketTransition' });
registerEnumType(SupportTicketEventKind, { name: 'SupportTicketEventKind' });
