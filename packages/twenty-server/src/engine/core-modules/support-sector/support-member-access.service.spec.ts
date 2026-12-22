import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { type DataSource } from 'typeorm';
import { SupportMemberAccessService } from 'src/engine/core-modules/support-sector/support-member-access.service';
import { type SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { SupportTicketAssignmentEntity } from 'src/engine/core-modules/support-ticket/support-ticket-assignment.entity';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { type UserSessionService } from 'src/engine/core-modules/user-session/services/user-session.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';

const input = {
  workspaceId: 'workspace',
  actorId: 'admin',
  userId: 'user',
  active: false,
  expectedPendingCount: 1,
  expectedSectorId: 'gti',
  transferTo: 'carlos',
};
const prepare = () => {
  const assignment = {
    workspaceId: 'workspace',
    ticketId: 'ticket',
    userWorkspaceId: 'fernanda',
    ticket: {
      id: 'ticket',
      workspaceId: 'workspace',
      sectorId: 'gti',
      revision: 4,
      status: 'IN_PROGRESS',
    },
  };
  const manager = {
    query: jest.fn(),
    findOne: jest
      .fn()
      .mockResolvedValue({
        id: 'fernanda',
        isDisabled: false,
        supportSectorId: 'gti',
      }),
    find: jest.fn().mockResolvedValue([assignment]),
    existsBy: jest.fn(
      async (entity: unknown) => entity === UserWorkspaceEntity,
    ),
    delete: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: () => ({
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn(),
    }),
  };
  const revokeAllSessionsForUser = jest.fn();
  const service = new SupportMemberAccessService(
    {
      transaction: (run: (m: typeof manager) => unknown) => run(manager),
    } as unknown as DataSource,
    {
      isWorkspaceAdmin: async () => true,
      assertActiveSector: jest.fn(),
    } as unknown as SupportSectorService,
    { revokeAllSessionsForUser } as unknown as UserSessionService,
  );
  return { service, manager, revokeAllSessionsForUser };
};

it('transfers and records both changes in the same workspace transaction', async () => {
  const { service, manager, revokeAllSessionsForUser } = prepare();
  await service.change(input);
  expect(manager.insert).toHaveBeenCalledWith(SupportTicketAssignmentEntity, {
    workspaceId: 'workspace',
    ticketId: 'ticket',
    userWorkspaceId: 'carlos',
  });
  expect(manager.insert).toHaveBeenCalledWith(
    SupportTicketEventEntity,
    expect.objectContaining({
      revision: 5,
      assigneeUserWorkspaceId: 'fernanda',
      kind: 'UNASSIGNED',
    }),
  );
  expect(manager.insert).toHaveBeenCalledWith(
    SupportTicketEventEntity,
    expect.objectContaining({
      revision: 6,
      assigneeUserWorkspaceId: 'carlos',
      kind: 'ASSIGNED',
    }),
  );
  expect(revokeAllSessionsForUser).toHaveBeenCalledWith(
    expect.objectContaining({
      manager,
      workspaceId: 'workspace',
      userId: 'user',
    }),
  );
});

it('rejects stale counts, self-deactivation and unavailable replacements before writing', async () => {
  const { service, manager, revokeAllSessionsForUser } = prepare();
  await expect(
    service.change({ ...input, actorId: 'fernanda' }),
  ).rejects.toThrow(ForbiddenException);
  await expect(
    service.change({ ...input, expectedPendingCount: 0 }),
  ).rejects.toThrow(ConflictException);
  manager.existsBy.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await expect(service.change(input)).rejects.toThrow(BadRequestException);
  expect(manager.delete).not.toHaveBeenCalled();
  expect(revokeAllSessionsForUser).not.toHaveBeenCalled();
});
it('keeps co-assignees without a duplicate assignment', async () => {
  const { service, manager } = prepare();
  manager.existsBy.mockResolvedValue(true);
  await service.change(input);
  expect(manager.delete).toHaveBeenCalledWith(
    SupportTicketAssignmentEntity,
    expect.objectContaining({ userWorkspaceId: 'fernanda' }),
  );
  expect(manager.insert).toHaveBeenCalledTimes(1);
});
