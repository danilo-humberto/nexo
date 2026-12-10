import { Trans, useLingui } from '@lingui/react/macro';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath, isDefined } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components/layout';
import {
  IconLock,
  IconHierarchy,
  IconSparkle2,
  IconUserPlus,
  IconUsers,
} from 'twenty-ui/icon';

import { SettingsDiscoveryHeroCard } from '@/settings/components/SettingsDiscoveryHeroCard';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsTabBar } from '@/settings/components/layout/SettingsTabBar';
import { useSettingsActiveTabId } from '@/settings/components/layout/useSettingsActiveTabId';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import {
  GET_SUPPORT_SECTORS_PAGE,
  SUPPORT_SECTORS_FIRST_PAGE,
} from '@/settings/support-sectors/graphql/supportSectorsPage';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';
import { useQuery } from '@apollo/client/react';
import {
  FeatureFlagKey,
  PermissionFlagType,
} from '~/generated-metadata/graphql';
import coverDark from '~/pages/settings/members/assets/cover-dark.png';
import coverLight from '~/pages/settings/members/assets/cover-light.png';
import { SettingsWorkspaceMembersInviteTab } from '~/pages/settings/members/tabs/SettingsWorkspaceMembersInviteTab';
import { SettingsWorkspaceMembersRolesTab } from '~/pages/settings/members/tabs/SettingsWorkspaceMembersRolesTab';
import { SettingsWorkspaceMembersTeamTab } from '~/pages/settings/members/tabs/SettingsWorkspaceMembersTeamTab';
import { SettingsSupportSectorsTab } from '~/pages/settings/members/tabs/SettingsSupportSectorsTab';

const MEMBERS_TAB_LIST_ID = 'members-tab-list';

const MEMBERS_TAB_TEAM_ID = 'team';
const MEMBERS_TAB_INVITE_ID = 'invite';
const MEMBERS_TAB_ROLES_ID = 'roles';
const MEMBERS_TAB_SECTORS_ID = 'sectors';

const SETTINGS_MEMBERS_HERO_INSTANCE_ID_PREFIX = 'settings-members-hero';

export const SettingsWorkspaceMembers = () => {
  const { t } = useLingui();

  const hasRolesPermission = useHasPermissionFlag(PermissionFlagType.ROLES);
  const isSupportCenterEnabled = useIsFeatureEnabled(
    FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED,
  );
  const hasMembersPermission = useHasPermissionFlag(
    PermissionFlagType.WORKSPACE_MEMBERS,
  );
  const canCheckSectorAccess = isSupportCenterEnabled && hasMembersPermission;
  const { data: firstSectorPage } = useQuery(GET_SUPPORT_SECTORS_PAGE, {
    variables: SUPPORT_SECTORS_FIRST_PAGE,
    skip: !canCheckSectorAccess,
  });
  const canManageSectors =
    canCheckSectorAccess && isDefined(firstSectorPage?.supportSectorsPage);

  const tabs = [
    { id: MEMBERS_TAB_TEAM_ID, title: t`Team`, Icon: IconUsers },
    { id: MEMBERS_TAB_INVITE_ID, title: t`Invite`, Icon: IconUserPlus },
    ...(canManageSectors
      ? [{ id: MEMBERS_TAB_SECTORS_ID, title: t`Setores`, Icon: IconHierarchy }]
      : []),
    ...(hasRolesPermission
      ? [{ id: MEMBERS_TAB_ROLES_ID, title: t`Roles`, Icon: IconLock }]
      : []),
  ];

  const activeTabId = useSettingsActiveTabId(
    MEMBERS_TAB_LIST_ID,
    tabs.map((tab) => tab.id),
  );
  const isSectorsTab = activeTabId === MEMBERS_TAB_SECTORS_ID;

  const renderActiveTabContent = () => {
    switch (activeTabId) {
      case MEMBERS_TAB_INVITE_ID:
        return <SettingsWorkspaceMembersInviteTab />;
      case MEMBERS_TAB_SECTORS_ID:
        return canManageSectors ? <SettingsSupportSectorsTab /> : null;
      case MEMBERS_TAB_ROLES_ID:
        return hasRolesPermission ? (
          <SettingsWorkspaceMembersRolesTab />
        ) : (
          <SettingsWorkspaceMembersTeamTab />
        );
      default:
        return <SettingsWorkspaceMembersTeamTab />;
    }
  };

  return (
    <SettingsPageLayout
      title={t`Members`}
      secondaryBar={
        <SettingsTabBar
          aria-label={t`Workspace members`}
          tabs={tabs}
          componentInstanceId={MEMBERS_TAB_LIST_ID}
        />
      }
      links={[
        {
          children: <Trans>Workspace</Trans>,
          href: getSettingsPath(SettingsPath.General),
        },
        { children: <Trans>Members</Trans> },
      ]}
    >
      <SettingsPageContainer maxWidth={isSectorsTab ? 1200 : undefined}>
        {!isSectorsTab && (
          <Section.Root>
            <SettingsDiscoveryHeroCard
              lightSrc={coverLight}
              darkSrc={coverDark}
              instanceIdPrefix={SETTINGS_MEMBERS_HERO_INSTANCE_ID_PREFIX}
              tabs={[
                {
                  id: 'members_walkthrough',
                  title: t`Walkthrough`,
                  Icon: IconSparkle2,
                  vimeoId: '1217964364',
                  hasSound: true,
                },
              ]}
              playButtonAriaLabel={t`Watch members demo`}
            />
          </Section.Root>
        )}
        {renderActiveTabContent()}
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};
