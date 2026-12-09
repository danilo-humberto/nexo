import { FeatureFlagKey } from 'twenty-shared/types';
import { type DataSource } from 'typeorm';

import { type ApplicationGrantRoleLookupService } from 'src/engine/core-modules/application/application-grant-role-lookup/services/application-grant-role-lookup.service';
import { PrincipalPermissionsReadService } from 'src/engine/permissions/principal-permissions-read.service';
import { type WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

describe('PrincipalPermissionsReadService sector CRM access', () => {
  const workspaceId = 'workspace';
  const userWorkspaceId = 'membership';
  const getOrRecompute = jest.fn();
  const findOne = jest.fn();
  const exists = jest.fn();
  const service = new PrincipalPermissionsReadService(
    { getOrRecompute } as unknown as WorkspaceCacheService,
    {} as ApplicationGrantRoleLookupService,
    { manager: { findOne, exists } } as unknown as DataSource,
  );

  const resolve = () =>
    service.resolveUserWorkspacePermissionsPrincipalsOrThrow({
      workspaceId,
      userWorkspaceId,
    });

  beforeEach(() => {
    jest.resetAllMocks();
    getOrRecompute.mockResolvedValue({
      userWorkspaceRoleMap: { [userWorkspaceId]: ['role'] },
      featureFlagsMap: {
        [FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED]: true,
        [FeatureFlagKey.IS_SUPPORT_SECTOR_CRM_ACCESS_ENABLED]: true,
      },
    });
  });

  it('preserves existing access with only the support center enabled', async () => {
    getOrRecompute.mockResolvedValue({
      userWorkspaceRoleMap: { [userWorkspaceId]: ['role'] },
      featureFlagsMap: { [FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED]: true },
    });

    expect((await resolve()).supportSectorCrmObjectIds).toBeUndefined();
    expect(findOne).not.toHaveBeenCalled();
  });

  it('uses current sector grants on the next resolution', async () => {
    findOne
      .mockResolvedValueOnce({
        id: userWorkspaceId,
        supportSector: {
          isActive: true,
          crmObjectMetadataIds: ['company'],
          crmTools: ['workflow'],
        },
      })
      .mockResolvedValueOnce({ id: userWorkspaceId, supportSector: null });
    exists.mockResolvedValue(false);

    const first = await resolve();
    expect(first.mainPrincipal.roleIds).toEqual(['role']);
    expect(first.supportSectorCrmObjectIds).toEqual(new Set(['company']));
    expect(first.supportSectorCrmTools).toEqual(new Set(['workflow']));
    const afterRevocation = await resolve();
    expect(afterRevocation.supportSectorCrmObjectIds).toEqual(new Set());
    expect(afterRevocation.supportSectorCrmTools).toEqual(new Set());
  });

  it('preserves the administrator role without sector membership', async () => {
    findOne.mockResolvedValue({ id: userWorkspaceId, supportSector: null });
    exists.mockResolvedValue(true);

    expect((await resolve()).supportSectorCrmObjectIds).toBeUndefined();
  });

  it('ignores grants belonging to a disabled sector', async () => {
    findOne.mockResolvedValue({
      id: userWorkspaceId,
      supportSector: { isActive: false, crmObjectMetadataIds: ['company'] },
    });
    exists.mockResolvedValue(false);

    expect((await resolve()).supportSectorCrmObjectIds).toEqual(new Set());
    expect(findOne).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        where: expect.objectContaining({ workspaceId, id: userWorkspaceId }),
      }),
    );
  });
});
