import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { FeatureFlagKey } from 'twenty-shared/types';
import { type DataSource, type EntityManager } from 'typeorm';

import { type SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { RoleTargetEntity } from 'src/engine/metadata-modules/role-target/role-target.entity';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { type WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

describe('SupportSectorService', () => {
  const workspaceId = 'workspace';
  const sectorId = 'sector';
  const userId = 'user';
  const userWorkspaceId = 'user-workspace';
  const getOrRecompute = jest.fn();
  const update = jest.fn();
  const exists = jest.fn();
  const findOne = jest.fn();
  const transaction = jest.fn();
  const service = new SupportSectorService(
    {
      withManager: () => ({ findOne }),
    } as unknown as WorkspaceScopedRepository<SupportSectorEntity>,
    { getOrRecompute } as unknown as WorkspaceCacheService,
    { manager: { exists }, transaction } as unknown as DataSource,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    transaction.mockImplementation(
      (callback: (manager: EntityManager) => unknown) =>
        callback({
          update,
        } as unknown as EntityManager),
    );
    getOrRecompute.mockResolvedValue({
      featureFlagsMap: { [FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED]: true },
    });
  });

  it('requires the standard admin role in the same workspace', async () => {
    exists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    await expect(
      service.assertCanManage(workspaceId, userWorkspaceId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.assertCanManage(workspaceId, userWorkspaceId),
    ).resolves.toBeUndefined();
    expect(exists).toHaveBeenCalledWith(RoleTargetEntity, {
      where: {
        workspaceId,
        userWorkspaceId,
        role: {
          workspaceId,
          universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
        },
      },
    });
  });

  it('keeps sector administration disabled without the workspace flag', async () => {
    getOrRecompute.mockResolvedValue({ featureFlagsMap: {} });

    await expect(
      service.assertCanManage(workspaceId, userWorkspaceId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(exists).not.toHaveBeenCalled();
  });

  it('updates the single sector on an existing active membership', async () => {
    findOne.mockResolvedValue({ id: sectorId });
    update.mockResolvedValue({ affected: 1 });

    await expect(
      service.assign(workspaceId, userId, sectorId),
    ).resolves.toEqual({
      userId,
      supportSectorId: sectorId,
    });
    expect(findOne).toHaveBeenCalledWith(workspaceId, {
      where: { id: sectorId, isActive: true },
      lock: { mode: 'pessimistic_read' },
    });
    expect(update).toHaveBeenCalledWith(
      UserWorkspaceEntity,
      { workspaceId, userId, deletedAt: expect.anything() },
      { supportSectorId: sectorId },
    );
  });

  it('rejects an inactive or foreign sector before writing a membership', async () => {
    findOne.mockResolvedValue(null);

    await expect(
      service.assign(workspaceId, userId, sectorId),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects assignments to a missing membership', async () => {
    update.mockResolvedValue({ affected: 0 });

    await expect(
      service.assign(workspaceId, userId, null),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
