import { Injectable } from '@nestjs/common';

import { isDefined } from 'twenty-shared/utils';

import { PermissionFlagType } from 'twenty-shared/constants';
import { FeatureFlagKey } from 'twenty-shared/types';

import { WorkspaceManyOrAllFlatEntityMapsCacheService } from 'src/engine/metadata-modules/flat-entity/services/workspace-many-or-all-flat-entity-maps-cache.service';
import { resolveUserWorkspaceIdsWithPermissionFlag } from 'src/engine/permissions/role/utils/resolve-user-workspace-ids-with-permission-flag.util';
import { SettingPermissionsService } from 'src/engine/permissions/setting-permissions.service';
import { PrincipalPermissionsReadService } from 'src/engine/permissions/principal-permissions-read.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { EventStreamService } from 'src/engine/subscriptions/event-stream.service';
import { SubscriptionService } from 'src/engine/subscriptions/subscription.service';
import { type EventStreamData } from 'src/engine/subscriptions/types/event-stream-data.type';
import { type EventStreamPayload } from 'src/engine/subscriptions/types/event-stream-payload.type';
import { type QueueJobEvent } from 'src/engine/subscriptions/types/queue-job-event.type';
import {
  invalidateSectorScopedMetadataEvents,
  isSectorScopedMetadataEvent,
} from 'src/engine/subscriptions/workspace-event-broadcaster/layout-event-invalidation.util';
import { type WorkspaceBroadcastEvent } from 'src/engine/subscriptions/workspace-event-broadcaster/types/workspace-broadcast-event.type';

// A stream carrying an application or an api key is narrower than the user it
// authenticates: the read guard intersects the user role with the application
// role, which this fan-out cannot evaluate, so a gated event must not reach it.
const isStreamScopedToItsUser = (streamData: EventStreamData): boolean =>
  !isDefined(streamData.authContext.applicationId) &&
  !isDefined(streamData.authContext.apiKeyId);

@Injectable()
export class WorkspaceEventBroadcaster {
  constructor(
    private readonly eventStreamService: EventStreamService,
    private readonly subscriptionService: SubscriptionService,
    private readonly flatEntityMapsCacheService: WorkspaceManyOrAllFlatEntityMapsCacheService,
    private readonly settingPermissionsService: SettingPermissionsService,
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly principalPermissionsReadService: PrincipalPermissionsReadService,
  ) {}

  async broadcast({
    workspaceId,
    events,
    updatedCollectionHash,
  }: {
    workspaceId: string;
    events: WorkspaceBroadcastEvent[];
    updatedCollectionHash?: string;
  }): Promise<void> {
    if (events.length === 0) {
      return;
    }

    const { featureFlagsMap } = await this.workspaceCacheService.getOrRecompute(
      workspaceId,
      ['featureFlagsMap'],
    );
    const isSectorAccessEnabled =
      featureFlagsMap[FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED] === true &&
      featureFlagsMap[FeatureFlagKey.IS_SUPPORT_SECTOR_CRM_ACCESS_ENABLED] ===
        true;
    const eventsWithPermission = isSectorAccessEnabled
      ? events.map((event) =>
          event.entityName === 'agent'
            ? { ...event, requiredPermissionFlag: PermissionFlagType.AI }
            : event,
        )
      : events;
    const unrestrictedMetadataUsers =
      isSectorAccessEnabled &&
      events.some((event) => isSectorScopedMetadataEvent(event.entityName))
        ? await this.resolveUnrestrictedMetadataUsers(workspaceId)
        : new Set<string>();

    const allowedUserWorkspaceIdsByPermissionFlag =
      await this.resolveAllowedUserWorkspaceIdsByPermissionFlag({
        workspaceId,
        events: eventsWithPermission,
        isSectorAccessEnabled,
      });

    await this.publishToActiveStreams(workspaceId, (streamData) => {
      const streamUserWorkspaceId = streamData.authContext.userWorkspaceId;

      const metadataEventsForStream = eventsWithPermission
        .filter((event) => {
          if (isDefined(event.requiredPermissionFlag)) {
            const isStreamAllowed =
              isStreamScopedToItsUser(streamData) &&
              isDefined(streamUserWorkspaceId) &&
              (allowedUserWorkspaceIdsByPermissionFlag
                .get(event.requiredPermissionFlag)
                ?.has(streamUserWorkspaceId) ??
                false);

            if (!isStreamAllowed) {
              return false;
            }
          }

          // Events without recipientUserWorkspaceIds are workspace-wide; delivered
          // to every stream. Events with the field are user-scoped; only delivered
          // to streams whose authContext.userWorkspaceId is in the list.
          if (
            isDefined(streamUserWorkspaceId) &&
            event.excludedUserWorkspaceIds?.includes(streamUserWorkspaceId)
          ) {
            return false;
          }

          if (!isDefined(event.recipientUserWorkspaceIds)) {
            return true;
          }

          return (
            isDefined(streamUserWorkspaceId) &&
            event.recipientUserWorkspaceIds.includes(streamUserWorkspaceId)
          );
        })
        .map((event) => ({
          metadataName: event.entityName,
          type: event.type,
          recordId: event.recordId,
          properties: event.properties,
          updatedCollectionHash,
        }));

      const mayReceiveMetadataSnapshots =
        isDefined(streamUserWorkspaceId) &&
        isStreamScopedToItsUser(streamData) &&
        unrestrictedMetadataUsers.has(streamUserWorkspaceId);
      const metadataEvents =
        isSectorAccessEnabled && !mayReceiveMetadataSnapshots
          ? invalidateSectorScopedMetadataEvents(metadataEventsForStream)
          : metadataEventsForStream;

      if (metadataEvents.length === 0) {
        return undefined;
      }

      return {
        objectRecordEventsWithQueryIds: [],
        metadataEvents,
      };
    });
  }

  async broadcastQueueJobEvent({
    workspaceId,
    userWorkspaceId,
    queueJobEvent,
  }: {
    workspaceId: string;
    userWorkspaceId?: string;
    queueJobEvent: QueueJobEvent;
  }): Promise<void> {
    await this.publishToActiveStreams(workspaceId, (streamData) =>
      !isDefined(userWorkspaceId) ||
      streamData.authContext.userWorkspaceId === userWorkspaceId
        ? {
            objectRecordEventsWithQueryIds: [],
            metadataEvents: [],
            queueJobEvents: [queueJobEvent],
          }
        : undefined,
    );
  }

  private async resolveUnrestrictedMetadataUsers(
    workspaceId: string,
  ): Promise<Set<string>> {
    const unrestrictedUsers = new Set<string>();
    const streamIds =
      await this.eventStreamService.getActiveStreamIds(workspaceId);

    if (streamIds.length === 0) {
      return unrestrictedUsers;
    }

    const streams = await this.eventStreamService.getStreamsData(
      workspaceId,
      streamIds,
    );
    const activeUsers = new Set(
      [...streams.values()]
        .filter(isDefined)
        .filter(isStreamScopedToItsUser)
        .map((stream) => stream.authContext.userWorkspaceId)
        .filter(isDefined),
    );

    await Promise.allSettled(
      [...activeUsers].map(async (userWorkspaceId) => {
        const principals =
          await this.principalPermissionsReadService.resolveUserWorkspacePermissionsPrincipalsOrThrow(
            {
              workspaceId,
              userWorkspaceId,
            },
          );

        if (principals.supportSectorCrmObjectIds === undefined) {
          unrestrictedUsers.add(userWorkspaceId);
        }
      }),
    );

    return unrestrictedUsers;
  }

  private async resolveAllowedUserWorkspaceIdsByPermissionFlag({
    workspaceId,
    events,
    isSectorAccessEnabled,
  }: {
    workspaceId: string;
    events: WorkspaceBroadcastEvent[];
    isSectorAccessEnabled: boolean;
  }): Promise<Map<PermissionFlagType, Set<string>>> {
    const requiredPermissionFlags = new Set(
      events
        .map((event) => event.requiredPermissionFlag)
        .filter((permissionFlag): permissionFlag is PermissionFlagType =>
          isDefined(permissionFlag),
        ),
    );

    const allowedUserWorkspaceIdsByPermissionFlag = new Map<
      PermissionFlagType,
      Set<string>
    >();

    if (requiredPermissionFlags.size === 0) {
      return allowedUserWorkspaceIdsByPermissionFlag;
    }

    const { flatRoleMaps, flatRolePermissionFlagMaps, flatRoleTargetMaps } =
      await this.flatEntityMapsCacheService.getOrRecomputeManyOrAllFlatEntityMaps(
        {
          workspaceId,
          flatMapsKeys: [
            'flatRoleMaps',
            'flatRolePermissionFlagMaps',
            'flatRoleTargetMaps',
          ],
        },
      );

    const streamIds = isSectorAccessEnabled
      ? await this.eventStreamService.getActiveStreamIds(workspaceId)
      : [];
    const activeUsers = new Set<string>();

    if (streamIds.length > 0) {
      const streams = await this.eventStreamService.getStreamsData(
        workspaceId,
        streamIds,
      );
      for (const [, stream] of streams) {
        const userWorkspaceId = stream?.authContext.userWorkspaceId;
        if (userWorkspaceId) {
          activeUsers.add(userWorkspaceId);
        }
      }
    }

    for (const permissionFlag of requiredPermissionFlags) {
      const roleAllowedUserIds = [
        ...resolveUserWorkspaceIdsWithPermissionFlag({
          permissionFlag,
          flatRoleMaps,
          flatRolePermissionFlagMaps,
          flatRoleTargetMaps,
        }),
      ];
      const allowedUserIds = isSectorAccessEnabled
        ? await Promise.all(
            roleAllowedUserIds
              .filter((userWorkspaceId) => activeUsers.has(userWorkspaceId))
              .map(async (userWorkspaceId) =>
                (await this.settingPermissionsService.userWorkspaceHasPermissionFlag(
                  {
                    workspaceId,
                    userWorkspaceId,
                    permissionFlag,
                  },
                ))
                  ? userWorkspaceId
                  : undefined,
              ),
          )
        : roleAllowedUserIds;

      allowedUserWorkspaceIdsByPermissionFlag.set(
        permissionFlag,
        new Set(allowedUserIds.filter(isDefined)),
      );
    }

    return allowedUserWorkspaceIdsByPermissionFlag;
  }

  private async publishToActiveStreams(
    workspaceId: string,
    buildPayloadForStream: (
      streamData: EventStreamData,
    ) => EventStreamPayload | undefined,
  ): Promise<void> {
    const activeStreamIds =
      await this.eventStreamService.getActiveStreamIds(workspaceId);

    if (activeStreamIds.length === 0) {
      return;
    }

    const streamsData = await this.eventStreamService.getStreamsData(
      workspaceId,
      activeStreamIds,
    );

    const streamIdsToRemove: string[] = [];

    for (const [streamChannelId, streamData] of streamsData) {
      if (!isDefined(streamData)) {
        streamIdsToRemove.push(streamChannelId);
        continue;
      }

      const payload = buildPayloadForStream(streamData);

      if (!isDefined(payload)) {
        continue;
      }

      await this.subscriptionService.publishToEventStream({
        workspaceId,
        eventStreamChannelId: streamChannelId,
        payload,
      });
    }

    await this.eventStreamService.removeFromActiveStreams(
      workspaceId,
      streamIdsToRemove,
    );
  }
}
