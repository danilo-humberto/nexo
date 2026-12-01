import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';
import { useQuery } from '@apollo/client/react';
import {
  FeatureFlagKey,
  GetSupportSectorsDocument,
  PermissionFlagType,
} from '~/generated-metadata/graphql';

export const useSupportSectors = () => {
  const isEnabled = useIsFeatureEnabled(
    FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED,
  );
  const hasMembersPermission = useHasPermissionFlag(
    PermissionFlagType.WORKSPACE_MEMBERS,
  );
  const { data, error, loading } = useQuery(GetSupportSectorsDocument, {
    skip: !isEnabled || !hasMembersPermission,
  });

  return {
    sectors:
      isEnabled && hasMembersPermission ? data?.supportSectors : undefined,
    error,
    loading,
  };
};
