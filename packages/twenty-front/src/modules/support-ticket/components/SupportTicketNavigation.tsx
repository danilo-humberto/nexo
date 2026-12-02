import { useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconListDetails, IconFiles, IconInbox } from 'twenty-ui/icon';
import { FeatureFlagKey } from '~/generated-metadata/graphql';

import { SUPPORT_TICKET_ACCESS } from '@/support-ticket/graphql/supportTickets';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';

const SupportTicketNavigationLinks = () => {
  const { t } = useLingui();
  const { pathname } = useLocation();
  const { data } = useQuery(SUPPORT_TICKET_ACCESS, {
    fetchPolicy: 'network-only',
  });
  const canAttend =
    data?.supportTicketAccess.isAdmin ||
    Boolean(data?.supportTicketAccess.sectorId);
  const mine = getAppPath(AppPath.MySupportTickets, { ticketId: null });
  const queue = getAppPath(AppPath.SupportTicketQueue, { ticketId: null });
  const forms = getAppPath(AppPath.SupportTicketForms, { sectorId: null });

  return (
    <div>
      <NavigationDrawerItem
        label={t`Meus Chamados`}
        to={mine}
        active={pathname === mine || pathname.startsWith(`${mine}/`)}
        Icon={IconListDetails}
      />
      {canAttend && (
        <>
          <NavigationDrawerItem
            label={t`Chamados do setor`}
            to={queue}
            active={pathname === queue || pathname.startsWith(`${queue}/`)}
            Icon={IconInbox}
          />
          <NavigationDrawerItem
            label={t`Formulários`}
            to={forms}
            active={pathname === forms || pathname.startsWith(`${forms}/`)}
            Icon={IconFiles}
          />
        </>
      )}
    </div>
  );
};

export const SupportTicketNavigation = () => {
  const enabled = useIsFeatureEnabled(FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED);

  return enabled ? <SupportTicketNavigationLinks /> : null;
};
