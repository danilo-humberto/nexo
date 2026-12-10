import { workspaceAuthContextStorage } from 'src/engine/core-modules/auth/storage/workspace-auth-context.storage';
import { type UserWorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { type NavigationMenuItemDTO } from 'src/engine/metadata-modules/navigation-menu-item/dtos/navigation-menu-item.dto';
import { NavigationMenuItemType } from 'src/engine/metadata-modules/navigation-menu-item/enums/navigation-menu-item-type.enum';
import { NavigationMenuItemAccessService } from 'src/engine/metadata-modules/navigation-menu-item/services/navigation-menu-item-access.service';

describe('NavigationMenuItemAccessService sector reads', () => {
  const authContext = {
    type: 'user',
    userWorkspaceId: 'caller',
    workspace: { id: 'workspace' },
  } as UserWorkspaceAuthContext;
  const makeMaps = (
    entries: {
      id: string;
      objectMetadataId?: string;
      isPrivate?: boolean;
      createdByUserWorkspaceId?: string;
    }[],
  ) => ({
    universalIdentifierById: Object.fromEntries(
      entries.map((entry) => [entry.id, entry.id]),
    ),
    byUniversalIdentifier: Object.fromEntries(
      entries.map((entry) => [entry.id, entry]),
    ),
  });
  const item = (
    id: string,
    type: NavigationMenuItemType,
    fields: Partial<NavigationMenuItemDTO> = {},
  ) => ({ id, type, ...fields }) as NavigationMenuItemDTO;
  const setup = (sectorScoped = true) => {
    const principals = {
      resolvePermissionsPrincipals: jest.fn().mockResolvedValue({
        supportSectorCrmObjectIds: sectorScoped
          ? new Set(['allowed'])
          : undefined,
        supportSectorCrmTools: new Set(['dashboard']),
        mainPrincipal: { roleIds: [] },
      }),
    };
    const records = {
      findObjectMetadataIdsWithReadableRecords: jest
        .fn()
        .mockResolvedValue(new Set(['allowed'])),
      filterGrantedRecordIds: jest
        .fn()
        .mockResolvedValue(new Set(['record-yes'])),
    };
    const maps = {
      getOrRecomputeManyOrAllFlatEntityMaps: jest.fn().mockResolvedValue({
        flatViewMaps: makeMaps([
          { id: 'view-no', objectMetadataId: 'restricted', isPrivate: false },
          { id: 'view-yes', objectMetadataId: 'allowed', isPrivate: false },
          {
            id: 'view-private',
            objectMetadataId: 'allowed',
            isPrivate: true,
            createdByUserWorkspaceId: 'other-user',
          },
        ]),
        flatPageLayoutMaps: makeMaps([
          { id: 'dashboard' },
          { id: 'layout-no', objectMetadataId: 'restricted' },
        ]),
        flatRoleMaps: makeMaps([]),
      }),
    };
    const settings = { hasPermissionFlag: jest.fn().mockResolvedValue(false) };
    const channels = { findChannels: jest.fn() };
    const service = new NavigationMenuItemAccessService(
      settings as never,
      principals as never,
      records as never,
      maps as never,
      channels as never,
    );

    return { service, records, maps };
  };

  it('preserves safe destinations and applies sector, record and tool permissions', async () => {
    const { service, records } = setup();
    const items = [
      item('folder', NavigationMenuItemType.FOLDER),
      item('record-shortcut', NavigationMenuItemType.RECORD, {
        targetObjectMetadataId: 'allowed',
        targetRecordId: 'record-yes',
      }),
      item('restricted-record', NavigationMenuItemType.RECORD, {
        targetObjectMetadataId: 'allowed',
        targetRecordId: 'record-no',
      }),
      item('restricted-view', NavigationMenuItemType.VIEW, {
        viewId: 'view-no',
      }),
      item('public-view', NavigationMenuItemType.VIEW, { viewId: 'view-yes' }),
      item('private-view', NavigationMenuItemType.VIEW, {
        viewId: 'view-private',
      }),
      item('dashboard-shortcut', NavigationMenuItemType.PAGE_LAYOUT, {
        pageLayoutId: 'dashboard',
      }),
      item('restricted-layout', NavigationMenuItemType.PAGE_LAYOUT, {
        pageLayoutId: 'layout-no',
      }),
      item('restricted-workflow', NavigationMenuItemType.WORKFLOW, {
        workflowId: 'workflow',
      }),
      item('restricted-agent', NavigationMenuItemType.AGENT, {
        agentId: 'agent',
      }),
      item('restricted-channel', NavigationMenuItemType.AGENT_CHAT_CHANNEL, {
        agentChatChannelId: 'channel',
      }),
    ];

    const visible = await workspaceAuthContextStorage.run(authContext, () =>
      service.filterReadableNavigationMenuItems(items),
    );

    expect(visible.map(({ id }) => id)).toEqual([
      'folder',
      'record-shortcut',
      'public-view',
      'dashboard-shortcut',
    ]);
    expect(records.filterGrantedRecordIds).toHaveBeenCalledTimes(1);
  });

  it('keeps shared and own destinations for users without sector restrictions', async () => {
    const { service, maps } = setup(false);
    const navigationItems = [
      item('shared', NavigationMenuItemType.NATIVE_PAGE, {
        nativePageKey: 'agents',
      }),
      item('own', NavigationMenuItemType.FOLDER, { userWorkspaceId: 'caller' }),
      item('other', NavigationMenuItemType.FOLDER, {
        userWorkspaceId: 'other-user',
      }),
    ];

    const visible = await workspaceAuthContextStorage.run(authContext, () =>
      service.filterReadableNavigationMenuItems(navigationItems),
    );

    expect(visible.map(({ id }) => id)).toEqual(['shared', 'own']);
    expect(maps.getOrRecomputeManyOrAllFlatEntityMaps).not.toHaveBeenCalled();
  });
});
