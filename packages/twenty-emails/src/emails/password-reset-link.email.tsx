import { Trans } from '@lingui/react';
import { NexoEmail } from 'src/components/NexoEmail';
import { Link } from 'src/components/Link';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';

type PasswordResetLinkEmailProps = {
  duration: string;
  hasPassword: boolean;
  link: string;
  locale: keyof typeof APP_LOCALES;
};

export const PasswordResetLinkEmail = ({
  duration,
  hasPassword,
  link,
  locale,
}: PasswordResetLinkEmailProps) => {
  const i18n = createI18nInstance(locale);
  const headline = hasPassword
    ? i18n._('Reset your password 🗝')
    : i18n._('Set your password 🗝');
  const ctaLabel = hasPassword ? i18n._('Reset') : i18n._('Set');

  return (
    <NexoEmail
      locale={locale}
      illustration="closed"
      title={headline}
      description={
        <>
          <Trans
            id="This link is only valid for the next {duration}. If the link does not work, you can use the login verification link directly:"
            values={{ duration }}
          />
          <br />
          <Link href={link} value={link} />
        </>
      }
      action={ctaLabel}
      href={link}
    />
  );
};

PasswordResetLinkEmail.PreviewProps = {
  duration: '24 hours',
  hasPassword: true,
  link: 'https://nexo.example/reset-password/123',
  locale: 'en',
} as PasswordResetLinkEmailProps;

export default PasswordResetLinkEmail;
