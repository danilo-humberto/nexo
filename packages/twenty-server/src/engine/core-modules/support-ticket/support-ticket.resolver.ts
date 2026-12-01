import { UseFilters, UseGuards } from '@nestjs/common';
import { Args, Field, Int, Mutation, ObjectType, Query } from '@nestjs/graphql';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { PreventNestToAutoLogGraphqlErrorsFilter } from 'src/engine/core-modules/graphql/filters/prevent-nest-to-auto-log-graphql-errors.filter';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketStatus,
  SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { SupportTicketService } from 'src/engine/core-modules/support-ticket/support-ticket.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthUserWorkspaceId } from 'src/engine/decorators/auth/auth-user-workspace-id.decorator';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';
import { PermissionsGraphqlApiExceptionFilter } from 'src/engine/permissions/utils/permissions-graphql-api-exception.filter';

@ObjectType()
class SupportTicketDetail {
  @Field(() => SupportTicketEntity)
  ticket: SupportTicketEntity;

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
class SupportTicketAssigneeCandidate {
  @Field(() => UUIDScalarType)
  userWorkspaceId: string;

  @Field(() => UUIDScalarType)
  userId: string;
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
    requiredPermissionFlags: [],
  }),
)
@UseFilters(
  PermissionsGraphqlApiExceptionFilter,
  PreventNestToAutoLogGraphqlErrorsFilter,
)
@MetadataResolver()
export class SupportTicketResolver {
  constructor(private readonly supportTicketService: SupportTicketService) {}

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
  ) {
    return this.supportTicketService.listMine(
      { workspaceId, userWorkspaceId },
      { offset, limit },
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
  ) {
    return this.supportTicketService.listQueue(
      { workspaceId, userWorkspaceId },
      { offset, limit, sectorId, status, assignedToMe },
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
  ) {
    return this.supportTicketService.open(
      { workspaceId, userWorkspaceId },
      { sectorId, subject, description },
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
