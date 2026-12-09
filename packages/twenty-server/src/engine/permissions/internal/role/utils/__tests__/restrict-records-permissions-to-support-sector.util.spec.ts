import { NO_ROLE_RECORDS_PERMISSIONS } from 'src/engine/permissions/constants/no-role-records-permissions.constant';
import { restrictRecordsPermissionsToSupportSector } from 'src/engine/permissions/internal/role/utils/restrict-records-permissions-to-support-sector.util';

describe('record permissions exposed to sector members', () => {
  const readable = {
    canCreateAllRecords: false,
    canReadAllRecords: true,
    canUpdateAllRecords: false,
    canSoftDeleteAllRecords: false,
    canDestroyAllRecords: false,
    unreadableFields: [],
    uneditableFields: [],
  };
  const recordsPermissions = {
    ...NO_ROLE_RECORDS_PERMISSIONS,
    objects: { company: readable, person: readable },
  };
  const restrict = (sectorObjectIds: ReadonlySet<string> | undefined) =>
    restrictRecordsPermissionsToSupportSector({
      recordsPermissions,
      sectorObjectIds,
      workspaceObjectIds: ['company', 'person', 'task'],
    });

  it('sends an explicit denial for objects outside the sector grant', () => {
    const result = restrict(new Set(['company']));

    expect(result.objects.company).toEqual(readable);
    expect(result.objects.person?.canReadAllRecords).toBe(false);
    expect(result.objects.task?.canReadAllRecords).toBe(false);
  });

  it('preserves the original role response for unrestricted users', () => {
    expect(restrict(undefined)).toBe(recordsPermissions);
  });
});
