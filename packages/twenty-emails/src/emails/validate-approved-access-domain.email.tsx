import { Trans } from '@lingui/react';
import { Img } from 'react-email';

import { NexoEmail } from 'src/components/NexoEmail';
import { Link } from 'src/components/Link';
import { getNexoMarkUrl } from 'src/constants/DefaultWorkspaceLogo';
import { capitalize } from 'src/utils/capitalize';
import { createI18nInstance } from 'src/utils/i18n.utils';
import { type APP_LOCALES } from 'twenty-shared/translations';
import { getImageAbsoluteURI } from 'twenty-shared/utils';

type SendApprovedAccessDomainValidationProps = {
  link: string;
  domain: string;
  workspace: { name: string | undefined; logo: string | undefined };
  sender: {
    email: string;
    firstName: string;
    lastName: string;
  };
  serverUrl: string;
  locale: keyof typeof APP_LOCALES;
};

export const SendApprovedAccessDomainValidation = ({
  link,
  domain,
  workspace,
  sender,
  serverUrl,
  locale,
}: SendApprovedAccessDomainValidationProps) => {
  const i18n = createI18nInstance(locale);
  const workspaceLogo = workspace.logo
    ? getImageAbsoluteURI({ imageUrl: workspace.logo, baseUrl: serverUrl })
    : null;

  const senderName = capitalize(sender.firstName);
  const senderEmail = sender.email;

  return (
    <NexoEmail
      locale={locale}
      illustration="resolved"
      title={i18n._('Validate domain')}
      serverUrl={serverUrl}
      description={
        <>
          <Trans
            id="{senderName} (<0>{senderEmail}</0>): Please validate this domain to allow users with <1>@{domain}</1> email addresses to join your workspace without requiring an invitation."
            values={{ senderName, senderEmail, domain }}
            components={{
              0: <Link href={`mailto:${senderEmail}`} value={senderEmail} />,
              1: <b />,
            }}
          />
        </>
      }
      action={i18n._('Validate domain')}
      href={link}
    >
      <>
        <Img
          style={{ margin: '0 auto 8px' }}
          src={workspaceLogo ?? getNexoMarkUrl(serverUrl)}
          width={40}
          height={40}
          alt={workspace.name ?? i18n._('Workspace logo')}
        />
        {workspace.name && <strong>{workspace.name}</strong>}
      </>
    </NexoEmail>
  );
};

SendApprovedAccessDomainValidation.PreviewProps = {
  link: 'https://nexo.example/validate-domain',
  domain: 'example.com',
  workspace: {
    name: 'Acme Inc.',
    logo: 'https://fakeimg.pl/200x200/?text=ACME&font=lobster',
  },
  sender: {
    email: 'john.doe@example.com',
    firstName: 'John',
    lastName: 'Doe',
  },
  serverUrl: 'https://nexo.example',
  locale: 'en',
};

export default SendApprovedAccessDomainValidation;
