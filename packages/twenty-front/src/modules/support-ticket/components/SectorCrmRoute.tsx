import { type ReactNode } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { useSectorCrmAccess } from '@/support-ticket/hooks/useSectorCrmAccess';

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
