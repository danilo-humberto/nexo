import { Trans } from '@lingui/react';
import { NexoEmail } from 'src/components/NexoEmail';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';

type ServerAdminAccessChangedEmailProps = {
  actorName: string;
  targetName: string;
  targetEmail: string;
  canAccessFullAdminPanel: boolean;
  canImpersonate: boolean;
  locale: keyof typeof APP_LOCALES;
};

export const ServerAdminAccessChangedEmail = ({
  actorName,
  targetName,
  targetEmail,
  canAccessFullAdminPanel,
  canImpersonate,
  locale,
}: ServerAdminAccessChangedEmailProps) => {
  const i18n = createI18nInstance(locale);
  const enabledLabel = i18n._('Enabled');
  const disabledLabel = i18n._('Disabled');
  const fullAdminStatus = canAccessFullAdminPanel
    ? enabledLabel
    : disabledLabel;
  const impersonateStatus = canImpersonate ? enabledLabel : disabledLabel;

  return (
    <NexoEmail
      locale={locale}
      illustration="closed"
      title={i18n._('Server administrator access changed')}
      description={
        <>
          <Trans
            id="{actorName} updated server administrator access for {targetName} ({targetEmail})."
            values={{ actorName, targetName, targetEmail }}
          />
          <br />
          <br />
          <Trans
            id="Full admin panel access: {fullAdminStatus}"
            values={{ fullAdminStatus }}
          />
          <br />
          <Trans
            id="Impersonation: {impersonateStatus}"
            values={{ impersonateStatus }}
          />
          <br />
          <br />
          <Trans id="If you did not expect this change, review your server administrators immediately." />
        </>
      }
    />
  );
};

ServerAdminAccessChangedEmail.PreviewProps = {
  actorName: 'John Doe',
  targetName: 'Jane Smith',
  targetEmail: 'jane.smith@example.com',
  canAccessFullAdminPanel: true,
  canImpersonate: false,
  locale: 'en',
} as ServerAdminAccessChangedEmailProps;

export default ServerAdminAccessChangedEmail;
