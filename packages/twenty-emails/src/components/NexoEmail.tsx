import { I18nProvider } from '@lingui/react';
import { type APP_LOCALES } from 'twenty-shared/translations';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type ReactNode } from 'react';
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Text,
} from 'react-email';

type NexoEmailProps = {
  locale: keyof typeof APP_LOCALES;
  serverUrl?: string;
  illustration:
    | 'opening'
    | 'reply'
    | 'forwarded'
    | 'progress'
    | 'resumed'
    | 'reopened'
    | 'waiting'
    | 'resolved'
    | 'closed'
    | 'invite';
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: string;
} & ({ href: string; action: string } | { href?: never; action?: never });

export const getEmailServerUrl = () =>
  process.env.SERVER_URL || 'http://localhost:3001';

export const NexoEmail = ({
  locale,
  serverUrl = getEmailServerUrl(),
  illustration,
  title,
  description,
  children,
  href,
  action,
  footer,
}: NexoEmailProps) => {
  const branding = new URL('/images/branding/', serverUrl);

  return (
    <I18nProvider i18n={createI18nInstance(locale)}>
      <Html lang={locale}>
        <Head>
          <title>{title}</title>
        </Head>
        <Body
          lang={locale}
          style={{
            margin: 0,
            backgroundColor: '#e1e9f4',
            fontFamily: '"Segoe UI", Arial, sans-serif',
            color: '#132e32',
            padding: '28px 10px',
          }}
        >
          <Container
            style={{
              width: '100%',
              maxWidth: 548,
              tableLayout: 'fixed',
              backgroundColor: '#ffffff',
              borderRadius: 25,
              textAlign: 'center',
              padding: '22px 24px 28px',
              overflowWrap: 'anywhere',
            }}
          >
            <Img
              src={new URL('nexo-logo.png', branding).href}
              width="120"
              alt="Nexo"
              style={{ margin: '0 auto 6px' }}
            />
            <Img
              src={new URL('email/' + illustration + '.png', branding).href}
              alt=""
              width="440"
              style={{
                width: '100%',
                maxWidth: 440,
                height: 'auto',
                margin: '0 auto 18px',
              }}
            />
            <Heading
              style={{
                fontSize: 32,
                lineHeight: '1.12',
                letterSpacing: '-1px',
                margin: '0 auto',
                maxWidth: 350,
              }}
            >
              {title}
            </Heading>
            {description && (
              <Text
                style={{
                  fontSize: 16,
                  lineHeight: '25px',
                  margin: '16px auto 24px',
                  maxWidth: 400,
                  color: '#465d61',
                }}
              >
                {description}
              </Text>
            )}
            {children}
            {href && (
              <Button
                href={href}
                style={{
                  backgroundColor: '#133e4b',
                  color: '#ffffff',
                  fontSize: 16,
                  fontWeight: 600,
                  borderRadius: 50,
                  padding: '15px 28px',
                  margin: children ? '26px auto' : '0 auto 26px',
                  textDecoration: 'none',
                }}
              >
                {action}
              </Button>
            )}
            <Text
              style={{
                fontSize: 13,
                lineHeight: '20px',
                color: '#536a70',
                margin: 0,
              }}
            >
              <strong>Nexo</strong>
              {footer && ' · ' + footer}
            </Text>
          </Container>
        </Body>
      </Html>
    </I18nProvider>
  );
};
