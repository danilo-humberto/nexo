import { Trans } from '@lingui/react';
import { NexoEmail } from 'src/components/NexoEmail';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';

type TwoFactorAuthenticationBackupCodesRegeneratedEmailProps = {
  workspaceDisplayName: string;
  locale: keyof typeof APP_LOCALES;
};

export const TwoFactorAuthenticationBackupCodesRegeneratedEmail = ({
  workspaceDisplayName,
  locale,
}: TwoFactorAuthenticationBackupCodesRegeneratedEmailProps) => {
  const i18n = createI18nInstance(locale);

  return (
    <NexoEmail
      locale={locale}
      illustration="closed"
      title={i18n._('New backup codes generated')}
      description={
        <>
          <Trans
            id="New backup codes were generated for your account in {workspaceDisplayName}. Your previous backup codes no longer work."
            values={{ workspaceDisplayName }}
          />
          <br />
          <br />
          <Trans id="If this was not you, change your password and generate new backup codes under Settings, Profile, Two-factor authentication." />
        </>
      }
    />
  );
};

TwoFactorAuthenticationBackupCodesRegeneratedEmail.PreviewProps = {
  workspaceDisplayName: 'Acme',
  locale: 'en',
} as TwoFactorAuthenticationBackupCodesRegeneratedEmailProps;

export default TwoFactorAuthenticationBackupCodesRegeneratedEmail;
