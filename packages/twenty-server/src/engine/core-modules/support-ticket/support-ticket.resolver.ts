import { UseFilters, UseGuards } from '@nestjs/common';
import {
  Args,
  Field,
  InputType,
  Int,
  Mutation,
  ObjectType,
  Query,
} from '@nestjs/graphql';

import GraphQLUpload from 'graphql-upload/GraphQLUpload.mjs';
import { GraphQLJSON, GraphQLJSONObject } from 'graphql-type-json';
import { PermissionFlagType } from 'twenty-shared/constants';
import {
  type SupportTicketFormField,
  type SupportTicketFormSnapshot,
} from 'twenty-shared/support-ticket-form';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { PreventNestToAutoLogGraphqlErrorsFilter } from 'src/engine/core-modules/graphql/filters/prevent-nest-to-auto-log-graphql-errors.filter';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketSort,
  SupportTicketStatus,
  SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { SUPPORT_TICKET_ACCESS_POLICY } from 'src/engine/core-modules/support-ticket/support-ticket-access-policy.constant';
import { type SupportTicketUpload } from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';
import { SupportTicketService } from 'src/engine/core-modules/support-ticket/support-ticket.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthUserWorkspaceId } from 'src/engine/decorators/auth/auth-user-workspace-id.decorator';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';
import { PrincipalPermissionsReadService } from 'src/engine/permissions/principal-permissions-read.service';
import { RecordPermissionsReadService } from 'src/engine/permissions/record-permissions-read.service';
import { SettingPermissionsService } from 'src/engine/permissions/setting-permissions.service';
import { PermissionsGraphqlApiExceptionFilter } from 'src/engine/permissions/utils/permissions-graphql-api-exception.filter';

@ObjectType()
class SupportTicketDetail {
  @Field(() => SupportTicketEntity)
  ticket: SupportTicketEntity;

  @Field(() => GraphQLJSONObject, { nullable: true })
  formSnapshot: SupportTicketFormSnapshot | null;

  @Field(() => [UUIDScalarType])
  assigneeUserWorkspaceIds: string[];

  @Field(() => [SupportTicketEventEntity])
  events: SupportTicketEventEntity[];
}

@ObjectType()
class SupportTicketAssignmentResult {
  @Field()
  applied: boolean;

  @Field(() => SupportTicketDetail)
  detail: SupportTicketDetail;
}

@ObjectType()
class SupportTicketFilterRequester {
  @Field(() => UUIDScalarType)
  userId: string;

  @Field()
  displayName: string;
}

@ObjectType()
class SupportTicketFilterAssignee {
  @Field(() => UUIDScalarType)
  userWorkspaceId: string;

  @Field()
  displayName: string;
}

@ObjectType()
class SupportTicketAssigneeCandidate extends SupportTicketFilterAssignee {
  @Field(() => UUIDScalarType)
  userId: string;
}

@ObjectType()
class SupportTicketAccess {
  @Field()
  isAdmin: boolean;

  @Field(() => UUIDScalarType, { nullable: true })
  sectorId: string | null;

  @Field(() => UUIDScalarType)
  userId: string;
}

@ObjectType()
class SupportSectorCrmAccess {
  @Field(() => [UUIDScalarType])
  objectIds: string[];

  @Field(() => [String])
  tools: string[];
}

@ObjectType()
class SupportTicketFormDefinition {
  @Field(() => UUIDScalarType)
  sectorId: string;

  @Field(() => Int)
  version: number;

  @Field(() => GraphQLJSON)
  fields: SupportTicketFormField[];
}

@InputType()
export class SupportTicketAttachmentInput implements SupportTicketUpload {
  @Field(() => UUIDScalarType)
  id: string;

  @Field(() => GraphQLUpload)
  file: SupportTicketUpload['file'];
}

@UseGuards(AccessPolicyGuard(SUPPORT_TICKET_ACCESS_POLICY))
@UseFilters(
  PermissionsGraphqlApiExceptionFilter,
  PreventNestToAutoLogGraphqlErrorsFilter,
)
@MetadataResolver()
export class SupportTicketResolver {
  constructor(
    private readonly supportTicketService: SupportTicketService,
    private readonly principalPermissionsReadService: PrincipalPermissionsReadService,
    private readonly recordPermissionsReadService: RecordPermissionsReadService,
    private readonly settingPermissionsService: SettingPermissionsService,
  ) {}

  @Query(() => SupportSectorCrmAccess, { nullable: true })
  async supportSectorCrmAccess(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
  ) {
    await this.supportTicketService.access({ workspaceId, userWorkspaceId });
    const principals =
      await this.principalPermissionsReadService.resolveUserWorkspacePermissionsPrincipalsOrThrow(
        {
          workspaceId,
          userWorkspaceId,
        },
      );

    if (principals.supportSectorCrmObjectIds === undefined) {
      return null;
    }

    const [objectIds, permissions] = await Promise.all([
      this.recordPermissionsReadService.findObjectMetadataIdsWithReadableRecords(
        {
          principals,
        },
      ),
      this.settingPermissionsService.getUserWorkspacePermissions({
        workspaceId,
        userWorkspaceId,
      }),
    ]);
    const tools = [...(principals.supportSectorCrmTools ?? [])].filter(
      (tool) =>
        tool === 'dashboard' ||
        (tool === 'workflow' &&
          permissions.permissionFlags[PermissionFlagType.WORKFLOWS]) ||
        (tool === 'agent' &&
          permissions.permissionFlags[PermissionFlagType.AI]),
    );

    return { objectIds: [...objectIds], tools };
  }

  @Mutation(() => SupportTicketAssignmentResult)
  setSupportTicketDueDate(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('dueDate', { type: () => String, nullable: true })
    dueDate: string | null,
    @Args('expectedRevision', { type: () => Int }) expectedRevision: number,
  ) {
    return this.supportTicketService.setDueDate(
      { workspaceId, userWorkspaceId },
      { ticketId, dueDate: dueDate ?? null, expectedRevision },
    );
  }

  @Query(() => SupportTicketAccess)
  supportTicketAccess(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
  ) {
    return this.supportTicketService.access({ workspaceId, userWorkspaceId });
  }

  @Query(() => SupportTicketFormDefinition)
  supportTicketForm(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
    @Args('forEditing', { type: () => Boolean, defaultValue: false })
    forEditing: boolean,
  ) {
    return this.supportTicketService.getForm(
      { workspaceId, userWorkspaceId },
      sectorId,
      forEditing,
    );
  }

  @Mutation(() => SupportTicketFormDefinition)
  saveSupportTicketForm(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
    @Args('version', { type: () => Int }) version: number,
    @Args('fields', { type: () => GraphQLJSON }) fields: unknown,
  ) {
    return this.supportTicketService.saveForm(
      { workspaceId, userWorkspaceId },
      sectorId,
      version,
      fields,
    );
  }

  @Query(() => [SupportSectorEntity])
  supportTicketDestinations(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
  ) {
    return this.supportTicketService.listDestinations({
      workspaceId,
      userWorkspaceId,
    });
  }

  @Query(() => [SupportTicketEntity])
  mySupportTickets(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('offset', { type: () => Int, defaultValue: 0 }) offset: number,
    @Args('limit', { type: () => Int, defaultValue: 30 }) limit: number,
    @Args('sectorId', { type: () => UUIDScalarType, nullable: true })
    sectorId?: string,
    @Args('status', { type: () => SupportTicketStatus, nullable: true })
    status?: SupportTicketStatus,
    @Args('sort', { type: () => SupportTicketSort, nullable: true })
    sort?: SupportTicketSort,
    @Args('assigneeIds', { type: () => [UUIDScalarType], nullable: true })
    assigneeIds?: string[],
    @Args('includeUnassigned', { type: () => Boolean, nullable: true })
    includeUnassigned?: boolean,
    @Args('statuses', { type: () => [SupportTicketStatus], nullable: true })
    statuses?: SupportTicketStatus[],
    @Args('sectorIds', { type: () => [UUIDScalarType], nullable: true })
    sectorIds?: string[],
    @Args('openedFrom', { type: () => Date, nullable: true })
    openedFrom?: Date,
    @Args('openedBefore', { type: () => Date, nullable: true })
    openedBefore?: Date,
    @Args('dueFrom', { type: () => String, nullable: true })
    dueFrom?: string,
    @Args('dueThrough', { type: () => String, nullable: true })
    dueThrough?: string,
    @Args('includeNoDueDate', { type: () => Boolean, nullable: true })
    includeNoDueDate?: boolean,
    @Args('groupDate', { type: () => String, nullable: true })
    groupDate?: string,
    @Args('search', { type: () => String, nullable: true })
    search?: string,
  ) {
    return this.supportTicketService.listMine(
      { workspaceId, userWorkspaceId },
      {
        offset,
        limit,
        sectorId,
        sectorIds,
        openedFrom,
        openedBefore,
        dueFrom,
        dueThrough,
        includeNoDueDate,
        groupDate,
        search,
        assigneeIds,
        includeUnassigned,
        status,
        statuses,
        sort,
      },
    );
  }

  @Query(() => [SupportTicketEntity])
  supportTicketQueue(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('offset', { type: () => Int, defaultValue: 0 }) offset: number,
    @Args('limit', { type: () => Int, defaultValue: 30 }) limit: number,
    @Args('assignedToMe', { type: () => Boolean, defaultValue: false })
    assignedToMe: boolean,
    @Args('sectorId', { type: () => UUIDScalarType, nullable: true })
    sectorId?: string,
    @Args('status', { type: () => SupportTicketStatus, nullable: true })
    status?: SupportTicketStatus,
    @Args('sort', { type: () => SupportTicketSort, nullable: true })
    sort?: SupportTicketSort,
    @Args('assigneeIds', { type: () => [UUIDScalarType], nullable: true })
    assigneeIds?: string[],
    @Args('includeUnassigned', { type: () => Boolean, nullable: true })
    includeUnassigned?: boolean,
    @Args('statuses', { type: () => [SupportTicketStatus], nullable: true })
    statuses?: SupportTicketStatus[],
    @Args('sectorIds', { type: () => [UUIDScalarType], nullable: true })
    sectorIds?: string[],
    @Args('openedFrom', { type: () => Date, nullable: true })
    openedFrom?: Date,
    @Args('openedBefore', { type: () => Date, nullable: true })
    openedBefore?: Date,
    @Args('dueFrom', { type: () => String, nullable: true })
    dueFrom?: string,
    @Args('dueThrough', { type: () => String, nullable: true })
    dueThrough?: string,
    @Args('includeNoDueDate', { type: () => Boolean, nullable: true })
    includeNoDueDate?: boolean,
    @Args('requesterIds', { type: () => [UUIDScalarType], nullable: true })
    requesterIds?: string[],
    @Args('includeExternal', { type: () => Boolean, nullable: true })
    includeExternal?: boolean,
    @Args('groupDate', { type: () => String, nullable: true })
    groupDate?: string,
    @Args('search', { type: () => String, nullable: true })
    search?: string,
  ) {
    return this.supportTicketService.listQueue(
      { workspaceId, userWorkspaceId },
      {
        offset,
        limit,
        sectorId,
        sectorIds,
        openedFrom,
        openedBefore,
        dueFrom,
        dueThrough,
        includeNoDueDate,
        assigneeIds,
        includeUnassigned,
        status,
        statuses,
        assignedToMe,
        requesterIds,
        includeExternal,
        groupDate,
        search,
        sort,
      },
    );
  }

  @Query(() => SupportTicketDetail)
  supportTicket(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
  ) {
    return this.supportTicketService.detail(
      { workspaceId, userWorkspaceId },
      ticketId,
    );
  }

  @Query(() => [SupportTicketFilterRequester])
  supportTicketFilterRequesters(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
  ) {
    return this.supportTicketService.listFilterRequesters({
      workspaceId,
      userWorkspaceId,
    });
  }

  @Query(() => [SupportTicketFilterAssignee])
  supportTicketFilterAssignees(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('mine', { type: () => Boolean }) mine: boolean,
  ) {
    return this.supportTicketService.listFilterAssignees(
      { workspaceId, userWorkspaceId },
      mine,
    );
  }

  @Query(() => [SupportTicketAssigneeCandidate])
  supportTicketAssigneeCandidates(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
  ) {
    return this.supportTicketService.listAssigneeCandidates(
      { workspaceId, userWorkspaceId },
      ticketId,
    );
  }

  @Mutation(() => SupportTicketDetail)
  openSupportTicket(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
    @Args('subject', { type: () => String }) subject: string,
    @Args('description', { type: () => String }) description: string,
    @Args('formVersion', { type: () => Int, nullable: true })
    formVersion?: number,
    @Args('answers', { type: () => GraphQLJSONObject, nullable: true })
    answers?: unknown,
    @Args('uploads', {
      type: () => [SupportTicketAttachmentInput],
      nullable: true,
    })
    uploads?: SupportTicketAttachmentInput[],
  ) {
    return this.supportTicketService.open(
      { workspaceId, userWorkspaceId },
      { sectorId, subject, description, formVersion, answers, uploads },
    );
  }

  @Mutation(() => SupportTicketDetail)
  replyToSupportTicket(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('body', { type: () => String }) body: string,
  ) {
    return this.supportTicketService.reply(
      { workspaceId, userWorkspaceId },
      ticketId,
      body,
    );
  }

  @Mutation(() => SupportTicketDetail)
  transitionSupportTicket(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('action', { type: () => SupportTicketTransition })
    action: SupportTicketTransition,
  ) {
    return this.supportTicketService.transition(
      { workspaceId, userWorkspaceId },
      ticketId,
      action,
    );
  }

  @Mutation(() => SupportTicketDetail)
  forwardSupportTicket(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
  ) {
    return this.supportTicketService.forward(
      { workspaceId, userWorkspaceId },
      ticketId,
      sectorId,
    );
  }

  @Mutation(() => SupportTicketAssignmentResult)
  setSupportTicketAssignee(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('assigneeUserWorkspaceId', { type: () => UUIDScalarType })
    assigneeUserWorkspaceId: string,
    @Args('assigned', { type: () => Boolean }) assigned: boolean,
    @Args('expectedRevision', { type: () => Int }) expectedRevision: number,
  ) {
    return this.supportTicketService.setAssignee(
      { workspaceId, userWorkspaceId },
      { ticketId, assigneeUserWorkspaceId, assigned, expectedRevision },
    );
  }
}
