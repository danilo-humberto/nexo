import { Trans } from '@lingui/react';
import { NexoEmail } from 'src/components/NexoEmail';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';

type SendEmailVerificationLinkEmailProps = {
  link: string;
  locale: keyof typeof APP_LOCALES;
  isEmailUpdate?: boolean;
};

export const SendEmailVerificationLinkEmail = ({
  link,
  locale,
  isEmailUpdate = false,
}: SendEmailVerificationLinkEmailProps) => {
  const i18n = createI18nInstance(locale);
  const title = isEmailUpdate
    ? i18n._('Confirm your new email address')
    : i18n._('Confirm your email address');
  const ctaLabel = isEmailUpdate
    ? i18n._('Confirm new email')
    : i18n._('Verify Email');

  return (
    <NexoEmail
      locale={locale}
      illustration="invite"
      title={title}
      description={
        <>
          {isEmailUpdate ? (
            <Trans id="We received a request to change the email address associated with your Nexo account. Click below to confirm this change." />
          ) : (
            <Trans id="Thanks for registering for an account on Nexo! Before we get started, we just need to confirm that this is you. Click below to verify your email address." />
          )}
        </>
      }
      action={ctaLabel}
      href={link}
    />
  );
};

SendEmailVerificationLinkEmail.PreviewProps = {
  link: 'https://nexo.example/verify-email/123',
  locale: 'en',
  isEmailUpdate: false,
};

export default SendEmailVerificationLinkEmail;
