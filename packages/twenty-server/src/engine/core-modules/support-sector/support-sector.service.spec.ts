import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { FeatureFlagKey } from 'twenty-shared/types';
import { type DataSource, type EntityManager, ILike } from 'typeorm';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { AppTokenEntity } from 'src/engine/core-modules/app-token/app-token.entity';
import { SupportTicketAssignmentEntity } from 'src/engine/core-modules/support-ticket/support-ticket-assignment.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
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
  const findMemberOrSector = jest.fn();
  const find = jest.fn();
  const findAndCount = jest.fn();
  const deleteAssignments = jest.fn();
  const insert = jest.fn();
  const existsBy = jest.fn();
  const countBy = jest.fn();
  const query = jest.fn();
  const transaction = jest.fn();
  const service = new SupportSectorService(
    {
      findAndCount,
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
          findOne: findMemberOrSector,
          find,
          delete: deleteAssignments,
          insert,
          existsBy,
          countBy,
          query,
        } as unknown as EntityManager),
    );
    getOrRecompute.mockResolvedValue({
      featureFlagsMap: { [FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED]: true },
    });
    findMemberOrSector.mockResolvedValue({
      id: userWorkspaceId,
      supportSectorId: null,
    });
    find.mockResolvedValue([]);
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

  it('paginates and counts matching sectors in the workspace', async () => {
    const items = [{ id: sectorId }];

    findAndCount.mockResolvedValue([items, 83]);

    await expect(
      service.listPage(workspaceId, {
        page: 2,
        pageSize: 40,
        search: '  QA_10%  ',
        isActive: false,
        acceptsExternalRequests: false,
      }),
    ).resolves.toEqual({ items, totalCount: 83 });
    expect(findAndCount).toHaveBeenCalledWith(workspaceId, {
      where: {
        name: ILike('%QA\\_10\\%%'),
        isActive: false,
        acceptsExternalRequests: false,
      },
      order: { name: 'ASC', id: 'ASC' },
      skip: 80,
      take: 40,
    });
  });

  it('returns the filtered count even when the requested page is empty', async () => {
    findAndCount.mockResolvedValue([[], 20]);

    await expect(
      service.listPage(workspaceId, { page: 1, pageSize: 20, search: ' ' }),
    ).resolves.toEqual({ items: [], totalCount: 20 });
    expect(findAndCount).toHaveBeenCalledWith(workspaceId, {
      where: {},
      order: { name: 'ASC', id: 'ASC' },
      skip: 20,
      take: 20,
    });
  });

  it.each([
    { page: -1, pageSize: 20 },
    { page: 0, pageSize: 100 },
    { page: 0, pageSize: 20, search: 'x'.repeat(121) },
  ])('rejects invalid sector page options before querying', async (options) => {
    await expect(service.listPage(workspaceId, options)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(findAndCount).not.toHaveBeenCalled();
  });

  it('stores unique CRM objects on the active sector in the workspace', async () => {
    findOne.mockResolvedValue({ id: sectorId });
    countBy.mockResolvedValue(1);

    await expect(
      service.setCrmObjects(
        workspaceId,
        sectorId,
        ['object', 'object'],
        ['workflow', 'workflow'],
      ),
    ).resolves.toEqual(['object']);
    expect(countBy).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ workspaceId }),
    );
    expect(update).toHaveBeenCalledWith(
      SupportSectorEntity,
      { workspaceId, id: sectorId },
      { crmObjectMetadataIds: ['object'], crmTools: ['workflow'] },
    );
  });

  it('rejects CRM objects unavailable in the workspace', async () => {
    findOne.mockResolvedValue({ id: sectorId });
    countBy.mockResolvedValue(0);

    await expect(
      service.setCrmObjects(workspaceId, sectorId, ['other-workspace-object']),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects unknown CRM tools before starting a transaction', async () => {
    await expect(
      service.setCrmObjects(workspaceId, sectorId, [], ['invalid-tool']),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('updates the single sector on an existing active membership', async () => {
    findOne.mockResolvedValue({ id: sectorId });
    await expect(
      service.assign(workspaceId, userId, sectorId, userWorkspaceId),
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
      { workspaceId, id: userWorkspaceId },
      { supportSectorId: sectorId },
    );
  });

  it('rejects an inactive or foreign sector before writing a membership', async () => {
    findOne.mockResolvedValue(null);

    await expect(
      service.assign(workspaceId, userId, sectorId, userWorkspaceId),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('preserves assignments when the sector UUID is written in uppercase', async () => {
    const sectorUuid = 'b0e0ca57-60ed-4344-8305-a195ca93e1ea';

    findOne.mockResolvedValue({ id: sectorUuid });
    findMemberOrSector.mockResolvedValue({
      id: userWorkspaceId,
      supportSectorId: sectorUuid,
    });

    await expect(
      service.assign(
        workspaceId,
        userId,
        sectorUuid.toUpperCase(),
        userWorkspaceId,
      ),
    ).resolves.toEqual({ userId, supportSectorId: sectorUuid });
    expect(deleteAssignments).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects assignments to a missing membership', async () => {
    findMemberOrSector.mockResolvedValue(null);

    await expect(
      service.assign(workspaceId, userId, null, userWorkspaceId),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('removes only the departing member and records the affected ticket revision', async () => {
    findMemberOrSector.mockResolvedValue({
      id: userWorkspaceId,
      supportSectorId: sectorId,
    });
    find.mockResolvedValue([
      {
        ticket: {
          id: 'ticket',
          workspaceId,
          sectorId,
          revision: 2,
          status: SupportTicketStatus.OPEN,
        },
      },
    ]);

    await service.assign(workspaceId, userId, null, 'admin');

    expect(deleteAssignments).toHaveBeenCalledWith(
      SupportTicketAssignmentEntity,
      { workspaceId, userWorkspaceId },
    );
    expect(insert).toHaveBeenCalledWith(
      SupportTicketEventEntity,
      expect.objectContaining({
        kind: SupportTicketEventKind.UNASSIGNED,
        actorUserWorkspaceId: 'admin',
        assigneeUserWorkspaceId: userWorkspaceId,
        revision: 3,
      }),
    );
  });

  it.each(['deactivate', 'reactivate'] as const)(
    'changes only the active flag on %s',
    async (action) => {
      const isActive = action === 'reactivate';
      const sector = {
        id: sectorId,
        isActive: !isActive,
        acceptsExternalRequests: true,
        formVersion: 3,
        crmTools: ['dashboard'],
      };
      findMemberOrSector.mockResolvedValueOnce(sector);
      await expect(service[action](workspaceId, sectorId)).resolves.toEqual({
        ...sector,
        isActive,
      });
      expect(findMemberOrSector).toHaveBeenCalledWith(SupportSectorEntity, {
        where: { workspaceId, id: sectorId },
        lock: { mode: 'pessimistic_write' },
      });
      expect(update).toHaveBeenCalledWith(
        SupportSectorEntity,
        { workspaceId, id: sectorId },
        { isActive },
      );
      expect(existsBy).toHaveBeenCalledTimes(isActive ? 0 : 2);
      expect(deleteAssignments).not.toHaveBeenCalled();
      findMemberOrSector.mockResolvedValueOnce({ ...sector, isActive });
      await service[action](workspaceId, sectorId);
      expect(update).toHaveBeenCalledTimes(1);
    },
  );

  it('cannot reactivate a missing or foreign sector', async () => {
    findMemberOrSector.mockResolvedValueOnce(null);
    await expect(
      service.reactivate(workspaceId, sectorId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    [true, false],
    [false, true],
  ])(
    'blocks deactivation with pending tickets (%s) or invitations (%s)',
    async (hasPendingTickets, hasActiveInvitations) => {
      findMemberOrSector.mockResolvedValue({ id: sectorId, isActive: true });
      existsBy
        .mockResolvedValueOnce(hasPendingTickets)
        .mockResolvedValueOnce(hasActiveInvitations);

      await expect(
        service.deactivate(workspaceId, sectorId),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(existsBy).toHaveBeenNthCalledWith(
        1,
        SupportTicketEntity,
        expect.objectContaining({ workspaceId, sectorId }),
      );
      expect(existsBy).toHaveBeenNthCalledWith(
        2,
        AppTokenEntity,
        expect.objectContaining({ workspaceId }),
      );
      expect(update).not.toHaveBeenCalled();
    },
  );
});
