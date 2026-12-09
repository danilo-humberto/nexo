import { useLocation } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import { useQuery } from '@apollo/client/react';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { NavigationMenuItemFolderContentDispatcherEffect } from '@/navigation-menu-item/edit/components/NavigationMenuItemFolderContentDispatcher';
import { useNavigationMenuItemsByFolder } from '@/navigation-menu-item/display/folder/hooks/useNavigationMenuItemsByFolder';
import { MainNavigationDrawerScrollableItems } from '@/navigation/components/MainNavigationDrawerScrollableItems';
import { useCurrentNavigationMenuItemFolderId } from '@/navigation-menu-item/common/hooks/useCurrentNavigationMenuItemFolderId';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { FIND_ALL_STANDALONE_PAGE_LAYOUTS } from '@/page-layout/graphql/queries/findAllStandalonePageLayouts';
import { SupportTicketNavigation } from '@/support-ticket/components/SupportTicketNavigation';
import { useSectorCrmAccess } from '@/support-ticket/hooks/useSectorCrmAccess';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { IconListDetails } from 'twenty-ui/icon';

const DefaultNavigationContent = () => {
  const [currentNavigationMenuItemFolderId] =
    useCurrentNavigationMenuItemFolderId();
  const { navigationMenuItemsByFolder } = useNavigationMenuItemsByFolder();

  const openedNavigationMenuItemFolder = navigationMenuItemsByFolder.find(
    (folder) => folder.id === currentNavigationMenuItemFolderId,
  );

  return (
    <>
      {openedNavigationMenuItemFolder ? (
        <NavigationMenuItemFolderContentDispatcherEffect
          folderName={openedNavigationMenuItemFolder.folderName}
          folderId={openedNavigationMenuItemFolder.id ?? ''}
          navigationMenuItems={
            openedNavigationMenuItemFolder.navigationMenuItems
          }
        />
      ) : (
        <MainNavigationDrawerScrollableItems />
      )}
    </>
  );
};

const SectorStandalonePageLinks = ({ pathname }: { pathname: string }) => {
  const { data } = useQuery<{
    getPageLayouts: { id: string; name: string }[];
  }>(FIND_ALL_STANDALONE_PAGE_LAYOUTS);

  return data?.getPageLayouts.map((layout) => {
    const to = getAppPath(AppPath.PageLayoutPage, { pageLayoutId: layout.id });

    return (
      <NavigationDrawerItem
        key={layout.id}
        label={layout.name}
        to={to}
        active={pathname === to}
        Icon={IconListDetails}
      />
    );
  });
};

export const MainNavigationDrawerNavigationContent = () => {
  const access = useSectorCrmAccess();
  const { objectMetadataItems } = useObjectMetadataItems();
  const { pathname } = useLocation();
  const { t } = useLingui();

  if (access === null) return <DefaultNavigationContent />;

  return (
    <>
      <SupportTicketNavigation />
      {access?.tools.includes('workflow') && (
        <NavigationDrawerItem
          label={t`Workflows`}
          to={AppPath.WorkflowIndexPage}
          active={pathname === AppPath.WorkflowIndexPage}
          Icon={IconListDetails}
        />
      )}
      {access?.tools.includes('agent') && (
        <NavigationDrawerItem
          label={t`Agents`}
          to={AppPath.AgentIndexPage}
          active={pathname === AppPath.AgentIndexPage}
          Icon={IconListDetails}
        />
      )}
      {access?.tools.includes('dashboard') && (
        <SectorStandalonePageLinks pathname={pathname} />
      )}
      {objectMetadataItems
        .filter(
          (object) => object.isActive && access?.objectIds.includes(object.id),
        )
        .map((object) => {
          const to = getAppPath(AppPath.RecordIndexPage, {
            objectNamePlural: object.namePlural,
          });

          return (
            <NavigationDrawerItem
              key={object.id}
              label={object.labelPlural}
              Icon={IconListDetails}
              to={to}
              active={pathname === to}
            />
          );
        })}
    </>
  );
};
