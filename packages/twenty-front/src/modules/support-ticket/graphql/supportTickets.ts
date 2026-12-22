import { gql, type TypedDocumentNode } from '@apollo/client';
import {
  type SupportTicketForm,
  type SupportTicketFormAnswer,
  type SupportTicketFormField,
  type SupportTicketFormSnapshot,
} from 'twenty-shared/support-ticket-form';

export type SupportTicketStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_REQUESTER'
  | 'RESOLVED'
  | 'CLOSED';
export type SupportTicketAction =
  | 'START'
  | 'WAIT_FOR_REQUESTER'
  | 'RESOLVE'
  | 'CLOSE'
  | 'REOPEN';
export type SupportTicketAccess = {
  isAdmin: boolean;
  sectorId: string | null;
  userId: string;
};
export type SupportTicketDestination = { id: string; name: string };
export type SupportTicket = {
  id: string;
  subject: string;
  sectorId: string;
  requesterUserId: string | null;
  requesterName: string | null;
  requesterEmail?: string | null;
  assigneeNames: string[];
  createdAt: string;
  dueDate: string | null;
  status: SupportTicketStatus;
  updatedAt: string;
};
type SupportTicketEvent = {
  actorName?: string | null;
  revision: number;
  kind:
    | 'OPENED'
    | 'REQUESTER_REPLIED'
    | 'TEAM_REPLIED'
    | 'STATUS_CHANGED'
    | 'FORWARDED'
    | 'ASSIGNED'
    | 'UNASSIGNED'
    | 'DUE_DATE_CHANGED';
  status: SupportTicketStatus;
  sectorId: string;
  body: string | null;
  createdAt: string;
};
export type SupportTicketDetail = {
  ticket: SupportTicket & {
    description: string;
    revision: number;
    createdAt: string;
  };
  assigneeUserWorkspaceIds: string[];
  events: SupportTicketEvent[];
  formSnapshot: SupportTicketFormSnapshot | null;
};

const TICKET_SUMMARY = gql`
  fragment SupportCenterTicketSummary on SupportTicket {
    id
    sectorId
    requesterUserId
    requesterName
    requesterEmail
    assigneeNames
    createdAt
    dueDate
    subject
    status
    updatedAt
  }
`;

const TICKET_DETAIL = gql`
  fragment SupportCenterTicketDetail on SupportTicketDetail {
    ticket {
      ...SupportCenterTicketSummary
      description
      createdAt
      revision
    }
    assigneeUserWorkspaceIds
    formSnapshot
    events {
      actorName
      revision
      kind
      status
      sectorId
      body
      createdAt
    }
  }
  ${TICKET_SUMMARY}
`;

export const SUPPORT_TICKET_ACCESS: TypedDocumentNode<
  { supportTicketAccess: SupportTicketAccess },
  Record<string, never>
> = gql`
  query SupportCenterTicketAccess {
    supportTicketAccess {
      isAdmin
      sectorId
      userId
    }
  }
`;

export const SUPPORT_TICKET_DESTINATIONS: TypedDocumentNode<
  { supportTicketDestinations: SupportTicketDestination[] },
  Record<string, never>
> = gql`
  query SupportCenterTicketDestinations {
    supportTicketDestinations {
      id
      name
    }
  }
`;

export const SUPPORT_TICKET_FORM: TypedDocumentNode<
  { supportTicketForm: SupportTicketForm },
  { sectorId: string; forEditing: boolean }
> = gql`
  query SupportCenterTicketForm($sectorId: UUID!, $forEditing: Boolean!) {
    supportTicketForm(sectorId: $sectorId, forEditing: $forEditing) {
      sectorId
      version
      fields
    }
  }
`;

export const SAVE_SUPPORT_TICKET_FORM: TypedDocumentNode<
  { saveSupportTicketForm: SupportTicketForm },
  { sectorId: string; version: number; fields: SupportTicketFormField[] }
> = gql`
  mutation SupportCenterSaveTicketForm(
    $sectorId: UUID!
    $version: Int!
    $fields: JSON!
  ) {
    saveSupportTicketForm(
      sectorId: $sectorId
      version: $version
      fields: $fields
    ) {
      sectorId
      version
      fields
    }
  }
`;

export type SupportTicketSort =
  | 'UPDATED_DESC'
  | 'UPDATED_ASC'
  | 'SUBJECT_ASC'
  | 'SUBJECT_DESC';

export const SUPPORT_TICKET_FILTER_ASSIGNEES: TypedDocumentNode<
  {
    supportTicketFilterAssignees: Array<{
      userWorkspaceId: string;
      displayName: string;
    }>;
  },
  { mine: boolean }
> = gql`
  query SupportCenterFilterAssignees($mine: Boolean!) {
    supportTicketFilterAssignees(mine: $mine) {
      userWorkspaceId
      displayName
    }
  }
`;

type TicketListVariables = {
  groupDate?: string;
  search?: string;
  assigneeIds?: string[];
  openedFrom?: string;
  openedBefore?: string;
  dueFrom?: string;
  dueThrough?: string;
  includeNoDueDate?: boolean;
  includeUnassigned?: boolean;
  offset: number;
  limit: number;
  sectorIds?: string[];
  statuses?: SupportTicketStatus[];
  sort?: SupportTicketSort;
};

export const MY_SUPPORT_TICKETS: TypedDocumentNode<
  { mySupportTickets: SupportTicket[] },
  TicketListVariables
> = gql`
  query SupportCenterMyTickets(
    $groupDate: String
    $search: String
    $offset: Int!
    $limit: Int!
    $sectorIds: [UUID!]
    $statuses: [SupportTicketStatus!]
    $assigneeIds: [UUID!]
    $openedFrom: DateTime
    $openedBefore: DateTime
    $dueFrom: String
    $dueThrough: String
    $includeNoDueDate: Boolean
    $includeUnassigned: Boolean
    $sort: SupportTicketSort
  ) {
    mySupportTickets(
      groupDate: $groupDate
      search: $search
      offset: $offset
      limit: $limit
      sectorIds: $sectorIds
      statuses: $statuses
      assigneeIds: $assigneeIds
      openedFrom: $openedFrom
      openedBefore: $openedBefore
      dueFrom: $dueFrom
      dueThrough: $dueThrough
      includeNoDueDate: $includeNoDueDate
      includeUnassigned: $includeUnassigned
      sort: $sort
    ) {
      ...SupportCenterTicketSummary
    }
  }
  ${TICKET_SUMMARY}
`;

export const SUPPORT_TICKET_FILTER_REQUESTERS: TypedDocumentNode<
  {
    supportTicketFilterRequesters: Array<{
      userId: string;
      displayName: string;
    }>;
  },
  Record<string, never>
> = gql`
  query SupportCenterFilterRequesters {
    supportTicketFilterRequesters {
      userId
      displayName
    }
  }
`;

export const SUPPORT_TICKET_QUEUE: TypedDocumentNode<
  { supportTicketQueue: SupportTicket[] },
  TicketListVariables & {
    assignedToMe: boolean;
    requesterIds?: string[];
    includeExternal?: boolean;
  }
> = gql`
  query SupportCenterTicketQueue(
    $offset: Int!
    $limit: Int!
    $groupDate: String
    $search: String
    $assignedToMe: Boolean!
    $requesterIds: [UUID!]
    $includeExternal: Boolean
    $sectorIds: [UUID!]
    $statuses: [SupportTicketStatus!]
    $assigneeIds: [UUID!]
    $openedFrom: DateTime
    $openedBefore: DateTime
    $dueFrom: String
    $dueThrough: String
    $includeNoDueDate: Boolean
    $includeUnassigned: Boolean
    $sort: SupportTicketSort
  ) {
    supportTicketQueue(
      offset: $offset
      limit: $limit
      groupDate: $groupDate
      search: $search
      assignedToMe: $assignedToMe
      requesterIds: $requesterIds
      includeExternal: $includeExternal
      sectorIds: $sectorIds
      statuses: $statuses
      assigneeIds: $assigneeIds
      openedFrom: $openedFrom
      openedBefore: $openedBefore
      dueFrom: $dueFrom
      dueThrough: $dueThrough
      includeNoDueDate: $includeNoDueDate
      includeUnassigned: $includeUnassigned
      sort: $sort
    ) {
      ...SupportCenterTicketSummary
    }
  }
  ${TICKET_SUMMARY}
`;

type TicketId = { ticketId: string };
export const SET_SUPPORT_TICKET_DUE_DATE: TypedDocumentNode<
  {
    setSupportTicketDueDate: { applied: boolean; detail: SupportTicketDetail };
  },
  { ticketId: string; dueDate: string | null; expectedRevision: number }
> = gql`
  mutation SupportCenterSetDueDate(
    $ticketId: UUID!
    $dueDate: String
    $expectedRevision: Int!
  ) {
    setSupportTicketDueDate(
      ticketId: $ticketId
      dueDate: $dueDate
      expectedRevision: $expectedRevision
    ) {
      applied
      detail {
        ...SupportCenterTicketDetail
      }
    }
  }
  ${TICKET_DETAIL}
`;
export const SUPPORT_TICKET_DETAIL: TypedDocumentNode<
  { supportTicket: SupportTicketDetail },
  TicketId
> = gql`
  query SupportCenterTicket($ticketId: UUID!) {
    supportTicket(ticketId: $ticketId) {
      ...SupportCenterTicketDetail
    }
  }
  ${TICKET_DETAIL}
`;

export const SUPPORT_TICKET_CANDIDATES: TypedDocumentNode<
  {
    supportTicketAssigneeCandidates: Array<{
      userWorkspaceId: string;
      displayName: string;
    }>;
  },
  TicketId
> = gql`
  query SupportCenterTicketCandidates($ticketId: UUID!) {
    supportTicketAssigneeCandidates(ticketId: $ticketId) {
      userWorkspaceId
      displayName
    }
  }
`;

export const OPEN_SUPPORT_TICKET: TypedDocumentNode<
  { openSupportTicket: SupportTicketDetail },
  {
    sectorId: string;
    subject: string;
    description: string;
    formVersion: number;
    answers: Record<string, SupportTicketFormAnswer>;
    uploads: Array<{ id: string; file: File }>;
  }
> = gql`
  mutation SupportCenterOpenTicket(
    $sectorId: UUID!
    $subject: String!
    $description: String!
    $formVersion: Int!
    $answers: JSONObject!
    $uploads: [SupportTicketAttachmentInput!]!
  ) {
    openSupportTicket(
      sectorId: $sectorId
      subject: $subject
      description: $description
      formVersion: $formVersion
      answers: $answers
      uploads: $uploads
    ) {
      ...SupportCenterTicketDetail
    }
  }
  ${TICKET_DETAIL}
`;

export const REPLY_TO_SUPPORT_TICKET: TypedDocumentNode<
  { replyToSupportTicket: SupportTicketDetail },
  TicketId & { body: string }
> = gql`
  mutation SupportCenterReplyToTicket($ticketId: UUID!, $body: String!) {
    replyToSupportTicket(ticketId: $ticketId, body: $body) {
      ...SupportCenterTicketDetail
    }
  }
  ${TICKET_DETAIL}
`;

export const TRANSITION_SUPPORT_TICKET: TypedDocumentNode<
  { transitionSupportTicket: SupportTicketDetail },
  TicketId & { action: SupportTicketAction }
> = gql`
  mutation SupportCenterTransitionTicket(
    $ticketId: UUID!
    $action: SupportTicketTransition!
  ) {
    transitionSupportTicket(ticketId: $ticketId, action: $action) {
      ...SupportCenterTicketDetail
    }
  }
  ${TICKET_DETAIL}
`;

export const FORWARD_SUPPORT_TICKET: TypedDocumentNode<
  { forwardSupportTicket: SupportTicketDetail },
  TicketId & { sectorId: string }
> = gql`
  mutation SupportCenterForwardTicket($ticketId: UUID!, $sectorId: UUID!) {
    forwardSupportTicket(ticketId: $ticketId, sectorId: $sectorId) {
      ...SupportCenterTicketDetail
    }
  }
  ${TICKET_DETAIL}
`;

export const SET_SUPPORT_TICKET_ASSIGNEE: TypedDocumentNode<
  {
    setSupportTicketAssignee: { applied: boolean; detail: SupportTicketDetail };
  },
  TicketId & {
    assigneeUserWorkspaceId: string;
    assigned: boolean;
    expectedRevision: number;
  }
> = gql`
  mutation SupportCenterSetTicketAssignee(
    $ticketId: UUID!
    $assigneeUserWorkspaceId: UUID!
    $assigned: Boolean!
    $expectedRevision: Int!
  ) {
    setSupportTicketAssignee(
      ticketId: $ticketId
      assigneeUserWorkspaceId: $assigneeUserWorkspaceId
      assigned: $assigned
      expectedRevision: $expectedRevision
    ) {
      applied
      detail {
        ...SupportCenterTicketDetail
      }
    }
  }
  ${TICKET_DETAIL}
`;
