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
  locale: string;
  serverUrl: string;
  illustration: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
  href: string;
  action: string;
  footer: string;
};

export const NexoEmail = ({
  locale,
  serverUrl,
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
            maxWidth: 548,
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
          {children}
          <Button
            href={href}
            style={{
              backgroundColor: '#133e4b',
              color: '#ffffff',
              fontSize: 16,
              fontWeight: 600,
              borderRadius: 50,
              padding: '15px 28px',
              margin: '26px auto',
              textDecoration: 'none',
            }}
          >
            {action}
          </Button>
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
  );
};
