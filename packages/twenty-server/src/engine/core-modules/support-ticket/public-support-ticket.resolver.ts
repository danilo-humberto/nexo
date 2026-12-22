import { HttpException, UseFilters, UseGuards } from '@nestjs/common';
import { Args, Context, Int, Mutation, Query } from '@nestjs/graphql';

import { GraphQLJSONObject } from 'graphql-type-json';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { type GraphQLContext } from 'src/engine/api/graphql/graphql-config/interfaces/graphql-context.interface';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { PreventNestToAutoLogGraphqlErrorsFilter } from 'src/engine/core-modules/graphql/filters/prevent-nest-to-auto-log-graphql-errors.filter';
import {
  BaseGraphQLError,
  ErrorCode,
} from 'src/engine/core-modules/graphql/utils/graphql-errors.util';
import { PublicSupportTicketService } from 'src/engine/core-modules/support-ticket/public-support-ticket.service';
import { SupportTicketTransition } from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketAttachmentInput } from 'src/engine/core-modules/support-ticket/support-ticket.resolver';
import { ThrottlerService } from 'src/engine/core-modules/throttler/throttler.service';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { PublicEndpointGuard } from 'src/engine/guards/public-endpoint.guard';

@MetadataResolver()
@UseGuards(PublicEndpointGuard, NoPermissionGuard)
@UseFilters(PreventNestToAutoLogGraphqlErrorsFilter)
export class PublicSupportTicketResolver {
  constructor(
    private readonly tickets: PublicSupportTicketService,
    private readonly throttler: ThrottlerService,
  ) {}

  @Query(() => [GraphQLJSONObject])
  publicSupportTicketDestinations(
    @Args('workspaceId', { type: () => UUIDScalarType }) workspaceId: string,
  ) {
    return this.tickets.destinations(workspaceId);
  }

  @Query(() => GraphQLJSONObject)
  publicSupportTicketForm(
    @Args('workspaceId', { type: () => UUIDScalarType }) workspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
  ) {
    return this.withPublicErrors(() =>
      this.tickets.form(workspaceId, sectorId),
    );
  }

  @Mutation(() => GraphQLJSONObject)
  async openPublicSupportTicket(
    @Context() context: GraphQLContext,
    @Args('workspaceId', { type: () => UUIDScalarType }) workspaceId: string,
    @Args('sectorId', { type: () => UUIDScalarType }) sectorId: string,
    @Args('submissionId', { type: () => UUIDScalarType }) submissionId: string,
    @Args('name') name: string,
    @Args('email') email: string,
    @Args('subject') subject: string,
    @Args('description') description: string,
    @Args('formVersion', { type: () => Int }) formVersion: number,
    @Args('answers', { type: () => GraphQLJSONObject }) answers: unknown,
    @Args('uploads', {
      type: () => [SupportTicketAttachmentInput],
      nullable: true,
    })
    uploads?: SupportTicketAttachmentInput[],
  ) {
    await this.throttler.tokenBucketThrottleOrThrow(
      `public-support-opening:${workspaceId}:${context.req.ip ?? 'unknown'}`,
      1,
      20,
      60000,
    );

    return this.withPublicErrors(() =>
      this.tickets.open(
        workspaceId,
        {
          sectorId,
          submissionId,
          name,
          email,
          subject,
          description,
          formVersion,
          answers,
        },
        uploads ?? [],
      ),
    );
  }

  @Query(() => GraphQLJSONObject)
  publicSupportTicket(
    @Context() context: GraphQLContext,
    @Args('workspaceId', { type: () => UUIDScalarType }) workspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
  ) {
    return this.tickets.detail({
      workspaceId,
      ticketId,
      token: this.trackingToken(context),
    });
  }

  @Mutation(() => Boolean)
  async replyToPublicSupportTicket(
    @Context() context: GraphQLContext,
    @Args('workspaceId', { type: () => UUIDScalarType }) workspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('body') body: string,
  ) {
    await this.throttleTracking(context, ticketId);

    return this.tickets.reply(
      { workspaceId, ticketId, token: this.trackingToken(context) },
      body,
    );
  }

  @Mutation(() => Boolean)
  async transitionPublicSupportTicket(
    @Context() context: GraphQLContext,
    @Args('workspaceId', { type: () => UUIDScalarType }) workspaceId: string,
    @Args('ticketId', { type: () => UUIDScalarType }) ticketId: string,
    @Args('action', { type: () => SupportTicketTransition })
    action: SupportTicketTransition,
  ) {
    await this.throttleTracking(context, ticketId);

    return this.tickets.transition(
      { workspaceId, ticketId, token: this.trackingToken(context) },
      action,
    );
  }

  private trackingToken(context: GraphQLContext) {
    return context.req.get('x-support-ticket-token') ?? '';
  }

  private throttleTracking(context: GraphQLContext, ticketId: string) {
    return this.throttler.tokenBucketThrottleOrThrow(
      `public-support-tracking:${ticketId}:${context.req.ip ?? 'unknown'}`,
      1,
      30,
      60000,
    );
  }

  private async withPublicErrors<T>(operation: () => Promise<T>) {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof HttpException) {
        const payload = error.getResponse();
        const reason =
          typeof payload === 'object' && 'code' in payload
            ? payload.code
            : undefined;

        if (reason === 'FORM_CHANGED' || reason === 'SECTOR_UNAVAILABLE') {
          throw new BaseGraphQLError(error.message, ErrorCode.CONFLICT, {
            reason,
          });
        }
      }

      throw error;
    }
  }
}
