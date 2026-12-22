import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

import { FeatureFlagKey } from 'twenty-shared/types';
import {
  DataSource,
  type EntityManager,
  ILike,
  In,
  IsNull,
  MoreThan,
  Not,
  Raw,
} from 'typeorm';

import { AppTokenEntity } from 'src/engine/core-modules/app-token/app-token.entity';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SUPPORT_SECTOR_CRM_TOOLS } from 'src/engine/core-modules/support-sector/support-sector-crm-tool.constant';
import { lockSupportCenterWorkspace } from 'src/engine/core-modules/support-ticket/lock-support-center-workspace.util';
import { recordSupportTicketEvent } from 'src/engine/core-modules/support-ticket/record-support-ticket-event.util';
import { SupportTicketAssignmentEntity } from 'src/engine/core-modules/support-ticket/support-ticket-assignment.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { INVITATION_APP_TOKEN_TYPES } from 'src/engine/core-modules/workspace-invitation/constants/invitation-app-token-types';
import { ObjectMetadataEntity } from 'src/engine/metadata-modules/object-metadata/object-metadata.entity';
import { RoleTargetEntity } from 'src/engine/metadata-modules/role-target/role-target.entity';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { STANDARD_ROLE } from 'src/engine/workspace-manager/twenty-standard-application/constants/standard-role.constant';

@Injectable()
export class SupportSectorService {
  constructor(
    @InjectWorkspaceScopedRepository(SupportSectorEntity)
    private readonly sectorRepository: WorkspaceScopedRepository<SupportSectorEntity>,
    private readonly workspaceCacheService: WorkspaceCacheService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async canManage(workspaceId: string, userWorkspaceId: string) {
    if (!userWorkspaceId) {
      return false;
    }

    return (
      (await this.isEnabled(workspaceId)) &&
      (await this.isWorkspaceAdmin(workspaceId, userWorkspaceId))
    );
  }

  async assertEnabled(workspaceId: string) {
    if (!(await this.isEnabled(workspaceId))) {
      throw new ForbiddenException(
        'The support center is unavailable in this workspace.',
      );
    }
  }

  isWorkspaceAdmin(
    workspaceId: string,
    userWorkspaceId: string,
    manager = this.dataSource.manager,
  ) {
    return manager.exists(RoleTargetEntity, {
      where: {
        workspaceId,
        userWorkspaceId,
        role: {
          workspaceId,
          universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
        },
      },
    });
  }

  private async isEnabled(workspaceId: string) {
    const { featureFlagsMap } = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['featureFlagsMap'],
    );

    return featureFlagsMap[FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED] === true;
  }

  async assertCanManage(workspaceId: string, userWorkspaceId: string) {
    if (!(await this.canManage(workspaceId, userWorkspaceId))) {
      throw new ForbiddenException(
        'Only workspace administrators can manage sectors.',
      );
    }
  }

  async assertActiveSector(
    workspaceId: string,
    sectorId: string,
    manager?: EntityManager,
  ) {
    const repository = manager
      ? this.sectorRepository.withManager(manager)
      : this.sectorRepository;
    const sector = await repository.findOne(workspaceId, {
      where: { id: sectorId, isActive: true },
      ...(manager ? { lock: { mode: 'pessimistic_read' as const } } : {}),
    });

    if (!sector) {
      throw new BadRequestException('This sector is unavailable.');
    }

    return sector;
  }

  async list(workspaceId: string) {
    return this.sectorRepository.find(workspaceId, {
      order: { name: 'ASC', id: 'ASC' },
    });
  }

  async listPage(
    workspaceId: string,
    {
      page,
      pageSize,
      search,
      isActive,
      acceptsExternalRequests,
    }: {
      page: number;
      pageSize: number;
      search?: string | null;
      isActive?: boolean | null;
      acceptsExternalRequests?: boolean | null;
    },
  ) {
    if (!Number.isInteger(page) || page < 0) {
      throw new BadRequestException(
        'The sector page must be a nonnegative integer.',
      );
    }

    if (pageSize !== 20 && pageSize !== 40) {
      throw new BadRequestException('The sector page size must be 20 or 40.');
    }

    const name = search?.trim();

    if (name && name.length > 120) {
      throw new BadRequestException(
        'Search for a sector name of up to 120 characters.',
      );
    }

    const [items, totalCount] = await this.sectorRepository.findAndCount(
      workspaceId,
      {
        where: {
          ...(name
            ? { name: ILike(`%${name.replace(/[\\%_]/g, '\\$&')}%`) }
            : {}),
          ...(typeof isActive === 'boolean' ? { isActive } : {}),
          ...(typeof acceptsExternalRequests === 'boolean'
            ? { acceptsExternalRequests }
            : {}),
        },
        order: { name: 'ASC', id: 'ASC' },
        skip: page * pageSize,
        take: pageSize,
      },
    );

    return { items, totalCount };
  }

  async create(
    workspaceId: string,
    name: string,
    acceptsExternalRequests: boolean,
  ) {
    const trimmedName = name.trim();

    if (trimmedName.length === 0 || trimmedName.length > 120) {
      throw new BadRequestException(
        'Enter a sector name of up to 120 characters.',
      );
    }

    return this.sectorRepository.insertAndReturnOne(workspaceId, {
      name: trimmedName,
      acceptsExternalRequests,
    });
  }

  async listMemberships(workspaceId: string, userIds: string[]) {
    if (userIds.length === 0) {
      return [];
    }

    return this.dataSource.manager.find(UserWorkspaceEntity, {
      where: { workspaceId, userId: In(userIds) },
      select: { userId: true, supportSectorId: true },
    });
  }

  async assign(
    workspaceId: string,
    userId: string,
    sectorId: string | null,
    actorUserWorkspaceId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, workspaceId);

      const member = await manager.findOne(UserWorkspaceEntity, {
        where: { workspaceId, userId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });

      if (!member) {
        throw new NotFoundException('Workspace member not found.');
      }

      const activeSectorId =
        sectorId === null
          ? null
          : (await this.assertActiveSector(workspaceId, sectorId, manager)).id;

      if (member.supportSectorId !== activeSectorId) {
        const assignments = await manager.find(SupportTicketAssignmentEntity, {
          where: { workspaceId, userWorkspaceId: member.id },
          relations: { ticket: true },
        });

        await manager.delete(SupportTicketAssignmentEntity, {
          workspaceId,
          userWorkspaceId: member.id,
        });

        for (const { ticket } of assignments) {
          await recordSupportTicketEvent(
            manager,
            ticket,
            { ...ticket },
            actorUserWorkspaceId,
            SupportTicketEventKind.UNASSIGNED,
            { assigneeUserWorkspaceId: member.id },
          );
        }

        await manager.update(
          UserWorkspaceEntity,
          { id: member.id, workspaceId },
          {
            supportSectorId: activeSectorId,
          },
        );
      }

      return { userId, supportSectorId: activeSectorId };
    });
  }

  async setExternalIntake(
    workspaceId: string,
    sectorId: string,
    acceptsExternalRequests: boolean,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, workspaceId);
      const sector = await this.assertActiveSector(
        workspaceId,
        sectorId,
        manager,
      );

      await manager.update(
        SupportSectorEntity,
        { workspaceId, id: sector.id },
        { acceptsExternalRequests },
      );

      return { ...sector, acceptsExternalRequests };
    });
  }

  async setCrmObjects(
    workspaceId: string,
    sectorId: string,
    objectIds: string[],
    tools: string[] = [],
  ) {
    const crmObjectMetadataIds = [
      ...new Set(objectIds.map((objectId) => objectId.toLowerCase())),
    ];
    const crmTools = [...new Set(tools)];

    if (
      crmTools.some(
        (tool) => !SUPPORT_SECTOR_CRM_TOOLS.some((value) => value === tool),
      )
    ) {
      throw new BadRequestException('One or more CRM tools are unavailable.');
    }

    return this.dataSource.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, workspaceId);
      const sector = await this.assertActiveSector(
        workspaceId,
        sectorId,
        manager,
      );
      const objectCount = await manager.countBy(ObjectMetadataEntity, {
        workspaceId,
        id: In(crmObjectMetadataIds),
      });

      if (objectCount !== crmObjectMetadataIds.length) {
        throw new BadRequestException(
          'One or more CRM objects are unavailable.',
        );
      }

      await manager.update(
        SupportSectorEntity,
        { workspaceId, id: sector.id },
        { crmObjectMetadataIds, crmTools },
      );

      return crmObjectMetadataIds;
    });
  }

  deactivate(workspaceId: string, sectorId: string) {
    return this.setActive(workspaceId, sectorId, false);
  }

  reactivate(workspaceId: string, sectorId: string) {
    return this.setActive(workspaceId, sectorId, true);
  }

  private async setActive(
    workspaceId: string,
    sectorId: string,
    isActive: boolean,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, workspaceId);

      // Invitation creation and acceptance hold a shared lock on this sector.
      const sector = await manager.findOne(SupportSectorEntity, {
        where: { workspaceId, id: sectorId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!sector) {
        throw new NotFoundException('Support sector not found.');
      }

      if (sector.isActive === isActive) {
        return sector;
      }

      if (!isActive) {
        await this.assertCanDeactivate(manager, workspaceId, sector.id);
      }

      await manager.update(
        SupportSectorEntity,
        { workspaceId, id: sector.id },
        { isActive },
      );

      return { ...sector, isActive };
    });
  }

  private async assertCanDeactivate(
    manager: EntityManager,
    workspaceId: string,
    sectorId: string,
  ) {
    const hasPendingTickets = await manager.existsBy(SupportTicketEntity, {
      workspaceId,
      sectorId,
      status: Not(SupportTicketStatus.CLOSED),
    });
    const hasActiveInvitations = await manager.existsBy(AppTokenEntity, {
      workspaceId,
      type: In(INVITATION_APP_TOKEN_TYPES),
      deletedAt: IsNull(),
      revokedAt: IsNull(),
      expiresAt: MoreThan(new Date()),
      // Invitation context may preserve the UUID spelling supplied by the client.
      context: Raw(
        (alias) =>
          `LOWER(TRANSLATE(${alias} ->> 'supportSectorId', '{}-', '')) = :sectorId`,
        { sectorId: sectorId.replace(/-/g, '') },
      ),
    });

    if (hasPendingTickets || hasActiveInvitations) {
      throw new BadRequestException(
        'Forward pending tickets and cancel active invitations before deactivating this sector.',
      );
    }
  }
}
