import { createHash } from 'crypto';

import { type FlatApplication } from 'src/engine/core-modules/application/types/flat-application.type';

export const computeRecordExportPermissionsHash = ({
  permissionsHash,
  application,
  grantRoleId,
  sectorObjectIds,
}: {
  permissionsHash: string;
  application: Pick<FlatApplication, 'id' | 'requestedRoleId' | 'deletedAt'>;
  grantRoleId: string | undefined;
  sectorObjectIds?: ReadonlySet<string>;
}): string =>
  createHash('sha256')
    .update(
      JSON.stringify({
        permissionsHash,
        ...(sectorObjectIds && { sectorObjectIds: [...sectorObjectIds].sort() }),
        application: {
          id: application.id,
          // Key kept so hashes of exports started before the rename still match
          defaultRoleId: application.requestedRoleId,
          deletedAt: application.deletedAt,
          grantRoleId: grantRoleId ?? null,
        },
      }),
    )
    .digest('hex');
