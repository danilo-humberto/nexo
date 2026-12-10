import { Injectable } from '@nestjs/common';

import { workspaceAuthContextStorage } from 'src/engine/core-modules/auth/storage/workspace-auth-context.storage';
import { msg } from '@lingui/core/macro';
import { PermissionFlagType } from 'twenty-shared/constants';
import { isDefined } from 'twenty-shared/utils';

import { AgentChatChannelMetadataService } from 'src/engine/metadata-modules/agent-chat-channel/services/agent-chat-channel-metadata.service';
import { isAgentChatChannelOpenToRoles } from 'src/engine/metadata-modules/ai/ai-chat/utils/is-agent-chat-channel-open-to-roles.util';
import { WorkspaceManyOrAllFlatEntityMapsCacheService } from 'src/engine/metadata-modules/flat-entity/services/workspace-many-or-all-flat-entity-maps-cache.service';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type NavigationMenuItemDTO } from 'src/engine/metadata-modules/navigation-menu-item/dtos/navigation-menu-item.dto';
import {
  NavigationMenuItemException,
  NavigationMenuItemExceptionCode,
} from 'src/engine/metadata-modules/navigation-menu-item/navigation-menu-item.exception';
import { isViewVisibleToCaller } from 'src/engine/metadata-modules/view/utils/is-view-visible-to-caller.util';
import {
  PermissionsException,
  PermissionsExceptionCode,
  PermissionsExceptionMessage,
} from 'src/engine/permissions/permissions.exception';
import { PrincipalPermissionsReadService } from 'src/engine/permissions/principal-permissions-read.service';
import { RecordPermissionsReadService } from 'src/engine/permissions/record-permissions-read.service';
import { SettingPermissionsService } from 'src/engine/permissions/setting-permissions.service';

@Injectable()
export class NavigationMenuItemAccessService {
  constructor(
    private readonly settingPermissionsService: SettingPermissionsService,
    private readonly principalPermissionsReadService: PrincipalPermissionsReadService,
    private readonly recordPermissionsReadService: RecordPermissionsReadService,
    private readonly flatEntityMapsCacheService: WorkspaceManyOrAllFlatEntityMapsCacheService,
    private readonly channelMetadataService: AgentChatChannelMetadataService,
  ) {}

  async filterReadableNavigationMenuItems(
    items: NavigationMenuItemDTO[],
  ): Promise<NavigationMenuItemDTO[]> {
    const authContext = workspaceAuthContextStorage.getStore();

    if (items.length === 0 || authContext?.type !== 'user') {
      return items;
    }

    const ownedItems = items.filter(
      (item) =>
        !isDefined(item.userWorkspaceId) ||
        item.userWorkspaceId === authContext.userWorkspaceId,
    );
    const principals =
      await this.principalPermissionsReadService.resolvePermissionsPrincipals({
        authContext,
      });

    if (!isDefined(principals)) {
      return [];
    }
    if (principals.supportSectorCrmObjectIds === undefined) {
      return ownedItems;
    }

    const workspaceId = authContext.workspace.id;
    const [readableObjectIds, maps, allowWorkflows, allowAgents] =
      await Promise.all([
        this.recordPermissionsReadService.findObjectMetadataIdsWithReadableRecords(
          { principals },
        ),
        this.flatEntityMapsCacheService.getOrRecomputeManyOrAllFlatEntityMaps({
          workspaceId,
          flatMapsKeys: ['flatViewMaps', 'flatPageLayoutMaps', 'flatRoleMaps'],
        }),
        ownedItems.some(
          (item) =>
            isDefined(item.workflowId) || item.nativePageKey === 'workflows',
        ) &&
          this.settingPermissionsService.hasPermissionFlag({
            authContext,
            permissionFlag: PermissionFlagType.WORKFLOWS,
          }),
        ownedItems.some(
          (item) =>
            isDefined(item.agentId) ||
            isDefined(item.agentChatChannelId) ||
            item.nativePageKey === 'agents',
        ) &&
          this.settingPermissionsService.hasPermissionFlag({
            authContext,
            permissionFlag: PermissionFlagType.AI,
          }),
      ]);
    const readableChannelIds = new Set<string>();

    if (
      allowAgents &&
      ownedItems.some((item) => isDefined(item.agentChatChannelId))
    ) {
      const roles = principals.mainPrincipal.roleIds
        .map((id) =>
          findFlatEntityByIdInFlatEntityMaps({
            flatEntityId: id,
            flatEntityMaps: maps.flatRoleMaps,
          }),
        )
        .filter(isDefined);
      const channels =
        await this.channelMetadataService.findChannels(workspaceId);

      for (const channel of channels) {
        if (isAgentChatChannelOpenToRoles({ channel, roles })) {
          readableChannelIds.add(channel.id);
        }
      }
    }

    const candidates = ownedItems.filter((item) => {
      if (
        (isDefined(item.targetObjectMetadataId) &&
          !readableObjectIds.has(item.targetObjectMetadataId)) ||
        ((isDefined(item.workflowId) || item.nativePageKey === 'workflows') &&
          !allowWorkflows) ||
        ((isDefined(item.agentId) || item.nativePageKey === 'agents') &&
          !allowAgents) ||
        (isDefined(item.agentChatChannelId) &&
          !readableChannelIds.has(item.agentChatChannelId))
      ) {
        return false;
      }

      if (isDefined(item.viewId)) {
        const view = findFlatEntityByIdInFlatEntityMaps({
          flatEntityId: item.viewId,
          flatEntityMaps: maps.flatViewMaps,
        });

        if (
          !isDefined(view) ||
          !readableObjectIds.has(view.objectMetadataId) ||
          !isViewVisibleToCaller({ view, authContext })
        ) {
          return false;
        }
      }

      if (isDefined(item.pageLayoutId)) {
        const layout = findFlatEntityByIdInFlatEntityMaps({
          flatEntityId: item.pageLayoutId,
          flatEntityMaps: maps.flatPageLayoutMaps,
        });

        return (
          isDefined(layout) &&
          (isDefined(layout.objectMetadataId)
            ? readableObjectIds.has(layout.objectMetadataId)
            : principals.supportSectorCrmTools?.has('dashboard') === true)
        );
      }

      return true;
    });
    const recordIdsByObject = new Map<string, string[]>();

    for (const item of candidates) {
      if (
        !isDefined(item.targetRecordId) ||
        !isDefined(item.targetObjectMetadataId)
      ) {
        continue;
      }

      const objectId = item.targetObjectMetadataId;
      const recordIds = recordIdsByObject.get(objectId) ?? [];

      recordIds.push(item.targetRecordId);
      recordIdsByObject.set(objectId, recordIds);
    }

    const readableRecordsByObject = new Map(
      await Promise.all(
        Array.from(
          recordIdsByObject,
          async ([objectMetadataId, recordIds]) =>
            [
              objectMetadataId,
              await this.recordPermissionsReadService.filterGrantedRecordIds({
                principals,
                objectMetadataId,
                recordIds,
                operationType: 'read',
              }),
            ] as const,
        ),
      ),
    );

    return candidates.filter(
      (item) =>
        !isDefined(item.targetRecordId) ||
        (isDefined(item.targetObjectMetadataId) &&
          readableRecordsByObject
            .get(item.targetObjectMetadataId)
            ?.has(item.targetRecordId.toLowerCase()) === true),
    );
  }

  async canUserCreateNavigationMenuItem({
    userWorkspaceId,
    inputUserWorkspaceId,
  }: {
    userWorkspaceId: string | undefined;
    inputUserWorkspaceId: string | undefined;
  }): Promise<boolean> {
    if (!isDefined(inputUserWorkspaceId)) {
      const hasPermission =
        await this.settingPermissionsService.hasPermissionFlag({
          authContext: workspaceAuthContextStorage.getStore(),
          permissionFlag: PermissionFlagType.LAYOUTS,
        });

      if (!hasPermission) {
        throw new PermissionsException(
          PermissionsExceptionMessage.PERMISSION_DENIED,
          PermissionsExceptionCode.PERMISSION_DENIED,
          {
            userFriendlyMessage: msg`You do not have permission to create workspace-level navigation menu items. Please contact your workspace administrator for access.`,
          },
        );
      }

      return true;
    }

    if (!isDefined(userWorkspaceId)) {
      throw new NavigationMenuItemException(
        'User-level navigation menu items can only be created by authenticated users',
        NavigationMenuItemExceptionCode.INVALID_NAVIGATION_MENU_ITEM_INPUT,
      );
    }

    return true;
  }

  async canUserUpdateNavigationMenuItem({
    userWorkspaceId,
    existingUserWorkspaceId,
  }: {
    userWorkspaceId: string | undefined;
    existingUserWorkspaceId: string | null | undefined;
  }): Promise<boolean> {
    if (!isDefined(existingUserWorkspaceId)) {
      const hasPermission =
        await this.settingPermissionsService.hasPermissionFlag({
          authContext: workspaceAuthContextStorage.getStore(),
          permissionFlag: PermissionFlagType.LAYOUTS,
        });

      if (!hasPermission) {
        throw new PermissionsException(
          PermissionsExceptionMessage.PERMISSION_DENIED,
          PermissionsExceptionCode.PERMISSION_DENIED,
          {
            userFriendlyMessage: msg`You do not have permission to update workspace-level navigation menu items. Please contact your workspace administrator for access.`,
          },
        );
      }

      return true;
    }

    if (!isDefined(userWorkspaceId)) {
      throw new NavigationMenuItemException(
        'User-level navigation menu items can only be updated by authenticated users',
        NavigationMenuItemExceptionCode.INVALID_NAVIGATION_MENU_ITEM_INPUT,
      );
    }

    if (existingUserWorkspaceId !== userWorkspaceId) {
      throw new NavigationMenuItemException(
        'You can only update your own navigation menu items',
        NavigationMenuItemExceptionCode.INVALID_NAVIGATION_MENU_ITEM_INPUT,
      );
    }

    return true;
  }

  async canUserDeleteNavigationMenuItem({
    userWorkspaceId,
    existingUserWorkspaceId,
  }: {
    userWorkspaceId: string | undefined;
    existingUserWorkspaceId: string | null | undefined;
  }): Promise<boolean> {
    if (!isDefined(existingUserWorkspaceId)) {
      const hasPermission =
        await this.settingPermissionsService.hasPermissionFlag({
          authContext: workspaceAuthContextStorage.getStore(),
          permissionFlag: PermissionFlagType.LAYOUTS,
        });

      if (!hasPermission) {
        throw new PermissionsException(
          PermissionsExceptionMessage.PERMISSION_DENIED,
          PermissionsExceptionCode.PERMISSION_DENIED,
          {
            userFriendlyMessage: msg`You do not have permission to delete workspace-level navigation menu items. Please contact your workspace administrator for access.`,
          },
        );
      }

      return true;
    }

    if (!isDefined(userWorkspaceId)) {
      throw new NavigationMenuItemException(
        'User-level navigation menu items can only be deleted by authenticated users',
        NavigationMenuItemExceptionCode.INVALID_NAVIGATION_MENU_ITEM_INPUT,
      );
    }

    if (existingUserWorkspaceId !== userWorkspaceId) {
      throw new NavigationMenuItemException(
        'You can only delete your own navigation menu items',
        NavigationMenuItemExceptionCode.INVALID_NAVIGATION_MENU_ITEM_INPUT,
      );
    }

    return true;
  }
}
