import { gql, type TypedDocumentNode } from '@apollo/client';
import {
  type SupportTicketForm,
  type SupportTicketFormAnswer,
  type SupportTicketFormSnapshot,
} from 'twenty-shared/support-ticket-form';

import {
  type SupportTicketDestination,
  type SupportTicketStatus,
} from '@/support-ticket/graphql/supportTickets';

type WorkspaceVariables = { workspaceId: string };
type TrackingVariables = WorkspaceVariables & { ticketId: string };

type PublicSupportTicket = {
  subject: string;
  description: string;
  status: SupportTicketStatus;
  formSnapshot: SupportTicketFormSnapshot | null;
  messages: {
    revision: number;
    fromTeam: boolean;
    body: string;
    createdAt: string;
  }[];
};

export const PUBLIC_SUPPORT_TICKET_DESTINATIONS: TypedDocumentNode<
  { publicSupportTicketDestinations: SupportTicketDestination[] },
  WorkspaceVariables
> = gql`
  query PublicSupportTicketDestinations($workspaceId: UUID!) {
    publicSupportTicketDestinations(workspaceId: $workspaceId)
  }
`;

export const PUBLIC_SUPPORT_TICKET_FORM: TypedDocumentNode<
  { publicSupportTicketForm: SupportTicketForm },
  WorkspaceVariables & { sectorId: string }
> = gql`
  query PublicSupportTicketForm($workspaceId: UUID!, $sectorId: UUID!) {
    publicSupportTicketForm(workspaceId: $workspaceId, sectorId: $sectorId)
  }
`;

export const OPEN_PUBLIC_SUPPORT_TICKET: TypedDocumentNode<
  { openPublicSupportTicket: { id: string } },
  WorkspaceVariables & {
    sectorId: string;
    submissionId: string;
    name: string;
    email: string;
    subject: string;
    description: string;
    formVersion: number;
    answers: Record<string, SupportTicketFormAnswer>;
    uploads: { id: string; file: File }[];
  }
> = gql`
  mutation OpenPublicSupportTicket(
    $workspaceId: UUID!
    $sectorId: UUID!
    $submissionId: UUID!
    $name: String!
    $email: String!
    $subject: String!
    $description: String!
    $formVersion: Int!
    $answers: JSONObject!
    $uploads: [SupportTicketAttachmentInput!]
  ) {
    openPublicSupportTicket(
      workspaceId: $workspaceId
      sectorId: $sectorId
      submissionId: $submissionId
      name: $name
      email: $email
      subject: $subject
      description: $description
      formVersion: $formVersion
      answers: $answers
      uploads: $uploads
    )
  }
`;

export const PUBLIC_SUPPORT_TICKET: TypedDocumentNode<
  { publicSupportTicket: PublicSupportTicket },
  TrackingVariables
> = gql`
  query PublicSupportTicket($workspaceId: UUID!, $ticketId: UUID!) {
    publicSupportTicket(workspaceId: $workspaceId, ticketId: $ticketId)
  }
`;

export const REPLY_TO_PUBLIC_SUPPORT_TICKET: TypedDocumentNode<
  { replyToPublicSupportTicket: boolean },
  TrackingVariables & { body: string }
> = gql`
  mutation ReplyToPublicSupportTicket(
    $workspaceId: UUID!
    $ticketId: UUID!
    $body: String!
  ) {
    replyToPublicSupportTicket(
      workspaceId: $workspaceId
      ticketId: $ticketId
      body: $body
    )
  }
`;

export const TRANSITION_PUBLIC_SUPPORT_TICKET: TypedDocumentNode<
  { transitionPublicSupportTicket: boolean },
  TrackingVariables & { action: 'CLOSE' | 'REOPEN' }
> = gql`
  mutation TransitionPublicSupportTicket(
    $workspaceId: UUID!
    $ticketId: UUID!
    $action: SupportTicketTransition!
  ) {
    transitionPublicSupportTicket(
      workspaceId: $workspaceId
      ticketId: $ticketId
      action: $action
    )
  }
`;
