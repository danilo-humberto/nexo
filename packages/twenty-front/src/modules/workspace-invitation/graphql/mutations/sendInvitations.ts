import { gql } from '@apollo/client';

export const SEND_INVITATIONS = gql`
  mutation SendInvitations(
    $emails: [String!]!
    $roleId: UUID
    $supportSectorId: UUID
  ) {
    sendInvitations(
      emails: $emails
      roleId: $roleId
      supportSectorId: $supportSectorId
    ) {
      success
      errors
      result {
        ... on WorkspaceInvitation {
          id
          email
          roleId
          expiresAt
        }
      }
    }
  }
`;
