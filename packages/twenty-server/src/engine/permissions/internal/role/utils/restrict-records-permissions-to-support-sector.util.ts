import { type ObjectRecordsPermissions } from 'twenty-shared/types';

import { NO_ROLE_RECORDS_PERMISSIONS } from 'src/engine/permissions/constants/no-role-records-permissions.constant';
import { type RoleRecordsPermissions } from 'src/engine/permissions/types/role-records-permissions.type';

const DENIED_RECORDS: ObjectRecordsPermissions = {
  canCreateAllRecords: false,
  canReadAllRecords: false,
  canUpdateAllRecords: false,
  canSoftDeleteAllRecords: false,
  canDestroyAllRecords: false,
  unreadableFields: [],
  uneditableFields: [],
};

export const restrictRecordsPermissionsToSupportSector = ({
  recordsPermissions,
  sectorObjectIds,
  workspaceObjectIds,
}: {
  recordsPermissions: RoleRecordsPermissions;
  sectorObjectIds: ReadonlySet<string> | undefined;
  workspaceObjectIds: string[];
}): RoleRecordsPermissions => {
  if (sectorObjectIds === undefined) {
    return recordsPermissions;
  }

  return {
    ...NO_ROLE_RECORDS_PERMISSIONS,
    // The client interprets missing entries as defaults. Send an explicit
    // denial to keep relations to restricted objects out of its selections.
    objects: Object.fromEntries(
      workspaceObjectIds.map((id) => [
        id,
        (sectorObjectIds.has(id)
          ? recordsPermissions.objects[id]
          : undefined) ?? DENIED_RECORDS,
      ]),
    ),
  };
};
