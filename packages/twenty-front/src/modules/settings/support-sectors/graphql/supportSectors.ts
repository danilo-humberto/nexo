import { gql } from '@apollo/client';

export const GET_SUPPORT_SECTORS = gql`
  query GetSupportSectors {
    supportSectors {
      id
      name
      isActive
      acceptsExternalRequests
    }
  }
`;

export const GET_SUPPORT_SECTOR_MEMBERSHIPS = gql`
  query GetSupportSectorMemberships($userIds: [UUID!]!) {
    supportSectorMemberships(userIds: $userIds) {
      userId
      supportSectorId
    }
  }
`;

export const CREATE_SUPPORT_SECTOR = gql`
  mutation CreateSupportSector(
    $name: String!
    $acceptsExternalRequests: Boolean!
  ) {
    createSupportSector(
      name: $name
      acceptsExternalRequests: $acceptsExternalRequests
    ) {
      id
      name
      isActive
      acceptsExternalRequests
    }
  }
`;

export const ASSIGN_SUPPORT_SECTOR = gql`
  mutation AssignSupportSector($userId: UUID!, $sectorId: UUID) {
    assignSupportSector(userId: $userId, sectorId: $sectorId) {
      userId
      supportSectorId
    }
  }
`;
