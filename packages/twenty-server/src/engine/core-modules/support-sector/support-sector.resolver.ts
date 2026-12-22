import { UseFilters, UseGuards } from '@nestjs/common';
import { Args, Field, Int, Mutation, ObjectType, Query } from '@nestjs/graphql';

import { PermissionFlagType } from 'twenty-shared/constants';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { PreventNestToAutoLogGraphqlErrorsFilter } from 'src/engine/core-modules/graphql/filters/prevent-nest-to-auto-log-graphql-errors.filter';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportMemberAccessService } from 'src/engine/core-modules/support-sector/support-member-access.service';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthUserWorkspaceId } from 'src/engine/decorators/auth/auth-user-workspace-id.decorator';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';
import { PermissionsGraphqlApiExceptionFilter } from 'src/engine/permissions/utils/permissions-graphql-api-exception.filter';

@ObjectType()
class SupportSectorPage {
  @Field(() => [SupportSectorEntity])
  items: SupportSectorEntity[];

  @Field(() => Int)
  totalCount: number;
}

@ObjectType()
class SupportSectorMembership {
  @Field(() => UUIDScalarType)
  userId: string;

  @Field(() => UUIDScalarType, { nullable: true })
  supportSectorId: string | null;
}

@ObjectType()
class SupportSectorCrmConfiguration {
  @Field(() => [UUIDScalarType])
  objectIds: string[];

  @Field(() => [String])
  tools: string[];
}

@ObjectType()
class SupportTransferCandidate {
  @Field(() => UUIDScalarType)
  id: string;
  @Field(() => String)
  name: string;
}

@ObjectType()
class SupportMemberAccess {
  @Field(() => Boolean)
  active: boolean;
  @Field(() => String)
  name: string;
  @Field(() => Int)
  pendingCount: number;
  @Field(() => UUIDScalarType, { nullable: true })
  sectorId: string | null;
  @Field(() => [SupportTransferCandidate])
  candidates: SupportTransferCandidate[];
}

@UseGuards(
  AccessPolicyGuard({
    authPrincipals: {
      userSession: {
        standard: true,
        impersonated: false,
        playground: false,
        workspaceAgnostic: false,
      },
      apiKey: false,
      oauthClient: false,
      application: false,
    },
    requiredPermissionFlags: [PermissionFlagType.WORKSPACE_MEMBERS],
  }),
)
@UseFilters(
  PermissionsGraphqlApiExceptionFilter,
  PreventNestToAutoLogGraphqlErrorsFilter,
)
@MetadataResolver()
export class SupportSectorResolver {
  constructor(
    private readonly supportSectorService: SupportSectorService,
    private readonly memberAccess: SupportMemberAccessService,
  ) {}

  @Query(() => SupportMemberAccess)
  async supportMemberAccess(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() actorId: string,
    @Args('userId', { type: () => UUIDScalarType }) userId: string,
  ) {
    await this.supportSectorService.assertCanManage(id, actorId);
    return this.memberAccess.describe(id, userId);
  }

  @Mutation(() => Boolean)
  async setSupportMemberActive(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() actorId: string,
    @Args('userId', { type: () => UUIDScalarType }) userId: string,
    @Args('active', { type: () => Boolean }) active: boolean,
    @Args('expectedPendingCount', { type: () => Int })
    expectedPendingCount: number,
    @Args('expectedSectorId', { type: () => UUIDScalarType, nullable: true })
    expectedSectorId?: string,
    @Args('transferTo', { type: () => UUIDScalarType, nullable: true })
    transferTo?: string,
  ) {
    await this.supportSectorService.assertCanManage(id, actorId);
    return this.memberAccess.change({
      workspaceId: id,
      userId,
      actorId,
      active,
      expectedPendingCount,
      expectedSectorId: expectedSectorId ?? null,
      transferTo,
    });
  }

  @Query(() => [SupportSectorEntity], { nullable: true })
  async supportSectors(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
  ) {
    if (!(await this.supportSectorService.canManage(id, userWorkspaceId))) {
      return null;
    }

    return this.supportSectorService.list(id);
  }

  @Query(() => SupportSectorPage, { nullable: true })
  async supportSectorsPage(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('page', { type: () => Int }) page: number,
    @Args('pageSize', { type: () => Int }) pageSize: number,
    @Args('search', { type: () => String, nullable: true }) search?: string,
    @Args('isActive', { type: () => Boolean, nullable: true })
    isActive?: boolean,
    @Args('acceptsExternalRequests', { type: () => Boolean, nullable: true })
    acceptsExternalRequests?: boolean,
  ) {
    if (!(await this.supportSectorService.canManage(id, userWorkspaceId))) {
      return null;
    }

    return this.supportSectorService.listPage(id, {
      page,
      pageSize,
      search,
      isActive,
      acceptsExternalRequests,
    });
  }

  @Query(() => [SupportSectorMembership])
  async supportSectorMemberships(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('userIds', { type: () => [UUIDScalarType] }) userIds: string[],
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.listMemberships(id, userIds);
  }

  @Mutation(() => SupportSectorEntity)
  async createSupportSector(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('name', { type: () => String }) name: string,
    @Args('acceptsExternalRequests', { type: () => Boolean })
    acceptsExternalRequests: boolean,
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.create(id, name, acceptsExternalRequests);
  }

  @Mutation(() => SupportSectorMembership)
  async assignSupportSector(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('userId', { type: () => UUIDScalarType }) userId: string,
    @Args('sectorId', { type: () => UUIDScalarType, nullable: true })
    sectorId?: string | null,
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.assign(
      id,
      userId,
      sectorId ?? null,
      userWorkspaceId,
    );
  }

  @Mutation(() => SupportSectorEntity)
  async setSupportSectorExternalIntake(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
    @Args('acceptsExternalRequests', { type: () => Boolean })
    acceptsExternalRequests: boolean,
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.setExternalIntake(
      id,
      sectorId,
      acceptsExternalRequests,
    );
  }

  @Query(() => SupportSectorCrmConfiguration)
  async supportSectorCrmConfiguration(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    const sector = await this.supportSectorService.assertActiveSector(
      id,
      sectorId,
    );

    return {
      objectIds: sector.crmObjectMetadataIds,
      tools: sector.crmTools,
    };
  }

  @Mutation(() => [UUIDScalarType])
  async setSupportSectorCrmObjects(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
    @Args('objectIds', { type: () => [UUIDScalarType] }) objectIds: string[],
    @Args('tools', { type: () => [String] }) tools: string[],
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.setCrmObjects(
      id,
      sectorId,
      objectIds,
      tools,
    );
  }

  @Mutation(() => SupportSectorEntity)
  async deactivateSupportSector(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.deactivate(id, sectorId);
  }

  @Mutation(() => SupportSectorEntity)
  async reactivateSupportSector(
    @AuthWorkspace() { id }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
  ) {
    await this.supportSectorService.assertCanManage(id, userWorkspaceId);

    return this.supportSectorService.reactivate(id, sectorId);
  }
}
