import { type ReactNode } from 'react';
import { matchPath, Navigate, useLocation, useParams } from 'react-router-dom';
import { AppPath, SettingsPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { useSectorCrmAccess } from '@/support-ticket/hooks/useSectorCrmAccess';

const PERSONAL_SETTINGS = [
  SettingsPath.ProfilePage,
  SettingsPath.TwoFactorAuthenticationStrategyConfig,
  SettingsPath.Experience,
  SettingsPath.AppPreferences,
  SettingsPath.AppPreferencesApp,
  SettingsPath.AppPreferencesAccountDetail,
  SettingsPath.AppPreferencesNewAccount,
  SettingsPath.AppPreferencesAccountConfiguration,
  SettingsPath.AppPreferencesNewImapSmtpCaldavConnection,
  SettingsPath.AppPreferencesEditImapSmtpCaldavConnection,
];

const ROUTE_TOOLS: Partial<Record<AppPath, string>> = {
  [AppPath.WorkflowIndexPage]: 'workflow',
  [AppPath.WorkflowCoreShowPage]: 'workflow',
  [AppPath.AgentIndexPage]: 'agent',
  [AppPath.AgentShowPage]: 'agent',
  [AppPath.AiChat]: 'agent',
  [AppPath.AiChatInbox]: 'agent',
  [AppPath.PageLayoutPage]: 'dashboard',
};

export const SectorCrmRoute = ({
  path,
  children,
}: {
  path: AppPath;
  children: ReactNode;
}) => {
  const access = useSectorCrmAccess();
  const { objectMetadataItems } = useObjectMetadataItems();
  const { objectNamePlural, objectNameSingular } = useParams();
  const { pathname } = useLocation();

  // Personal settings keep their own permission checks inside SettingsRoutes.
  if (
    PERSONAL_SETTINGS.some((setting) =>
      matchPath(`/${AppPath.Settings}/${setting}`, pathname),
    )
  ) {
    return children;
  }

  if (access === undefined) return null;
  if (access === null) return children;

  const tool = ROUTE_TOOLS[path];
  if (tool && access.tools.includes(tool)) return children;

  const object = objectMetadataItems.find(
    (item) =>
      (objectNamePlural !== undefined &&
        item.namePlural === objectNamePlural) ||
      (objectNameSingular !== undefined &&
        item.nameSingular === objectNameSingular),
  );

  if (object && access.objectIds.includes(object.id)) return children;

  return (
    <Navigate
      to={getAppPath(AppPath.MySupportTickets, { ticketId: null })}
      replace
    />
  );
};
