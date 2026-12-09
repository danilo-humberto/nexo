import { gql, type TypedDocumentNode } from '@apollo/client';
import { skipToken, useQuery } from '@apollo/client/react';

import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';
import { FeatureFlagKey } from '~/generated-metadata/graphql';

type SectorCrmAccess = { objectIds: string[]; tools: string[] };

const GET_SECTOR_CRM_ACCESS: TypedDocumentNode<
  { supportSectorCrmAccess: SectorCrmAccess | null },
  Record<string, never>
> = gql`
  query GetSectorCrmAccess {
    supportSectorCrmAccess {
      objectIds
      tools
    }
  }
`;

// null preserves the ordinary workspace navigation; undefined keeps it hidden
// until the server has identified the current workspace's access.
export const useSectorCrmAccess = (): SectorCrmAccess | null | undefined => {
  const enabled = useIsFeatureEnabled(FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED);
  const { data, error, loading } = useQuery(
    GET_SECTOR_CRM_ACCESS,
    enabled ? { fetchPolicy: 'network-only' } : skipToken,
  );

  if (!enabled) return null;
  if (error) return { objectIds: [], tools: [] };
  if (loading) return undefined;

  return data?.supportSectorCrmAccess;
};
