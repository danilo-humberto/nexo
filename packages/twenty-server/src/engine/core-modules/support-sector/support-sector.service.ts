import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

import { FeatureFlagKey } from 'twenty-shared/types';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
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

    const { featureFlagsMap } = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['featureFlagsMap'],
    );

    return (
      featureFlagsMap[FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED] === true &&
      (await this.dataSource.manager.exists(RoleTargetEntity, {
        where: {
          workspaceId,
          userWorkspaceId,
          role: {
            workspaceId,
            universalIdentifier: STANDARD_ROLE.admin.universalIdentifier,
          },
        },
      }))
    );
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
  }

  async list(workspaceId: string) {
    return this.sectorRepository.find(workspaceId, {
      order: { name: 'ASC', id: 'ASC' },
    });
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

  async assign(workspaceId: string, userId: string, sectorId: string | null) {
    return this.dataSource.transaction(async (manager) => {
      if (sectorId !== null) {
        await this.assertActiveSector(workspaceId, sectorId, manager);
      }

      const result = await manager.update(
        UserWorkspaceEntity,
        { workspaceId, userId, deletedAt: IsNull() },
        { supportSectorId: sectorId },
      );

      if (result.affected !== 1) {
        throw new NotFoundException('Workspace member not found.');
      }

      return { userId, supportSectorId: sectorId };
    });
  }
}
