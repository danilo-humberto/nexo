import { NexoEmail } from 'src/components/NexoEmail';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';

type TestEmailProps = {
  locale: keyof typeof APP_LOCALES;
};

// This is a test email which isn't used in production
// It's useful to do tests and play in a local environment
export const TestEmail = ({ locale }: TestEmailProps) => {
  const i18n = createI18nInstance(locale);

  return (
    <NexoEmail
      locale={locale}
      illustration="invite"
      title={i18n._('Test email')}
    />
  );
};

TestEmail.PreviewProps = {
  locale: 'en',
};

export default TestEmail;
