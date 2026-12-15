import { I18nProvider, Trans } from '@lingui/react';
import { Img } from 'react-email';
import { type APP_LOCALES } from 'twenty-shared/translations';
import { getImageAbsoluteURI } from 'twenty-shared/utils';

import { NexoEmail } from 'src/components/NexoEmail';
import { createI18nInstance } from 'src/utils/i18n.utils';

type SendInviteLinkEmailProps = {
  link: string;
  workspace: { name: string | undefined; logo: string | undefined };
  sender: { email: string; firstName: string; lastName: string };
  serverUrl: string;
  locale: keyof typeof APP_LOCALES;
};

export const SendInviteLinkEmail = ({
  link,
  workspace,
  sender,
  serverUrl,
  locale,
}: SendInviteLinkEmailProps) => {
  const i18n = createI18nInstance(locale);
  const senderName =
    [sender.firstName, sender.lastName].filter(Boolean).join(' ').trim() ||
    sender.email;
  const workspaceName = workspace.name || 'Nexo';
  // Keep the original translated invitation for locales awaiting the new copy.
  const hasNewCopy = ['pt-BR', 'pt-PT', 'en'].includes(locale);
  const label = { fontSize: 13, color: '#587074', marginBottom: 4 };

  return (
    <I18nProvider i18n={i18n}>
      <NexoEmail
        locale={locale}
        serverUrl={serverUrl}
        illustration="invite"
        title={hasNewCopy ? i18n._("Let's work together?") : workspaceName}
        description={
          hasNewCopy ? (
            <Trans
              id="<0>{senderName}</0> invited you to join the <1>{workspaceName}</1> workspace on Nexo."
              values={{ senderName, workspaceName }}
              components={{ 0: <strong />, 1: <strong /> }}
            />
          ) : (
            <Trans
              id="{senderName} (<0>{senderEmail}</0>) has invited you to join a workspace called <1>{workspaceName}</1>."
              values={{ senderName, senderEmail: sender.email, workspaceName }}
              components={{
                0: (
                  <a
                    href={'mailto:' + sender.email}
                    style={{ color: '#075f59' }}
                  />
                ),
                1: <strong />,
              }}
            />
          )
        }
        href={link}
        action={i18n._('Accept invite')}
        footer={
          hasNewCopy
            ? i18n._(
                'If you were not expecting this invitation, ignore this email.',
              )
            : ''
        }
      >
        {workspace.logo && (
          <Img
            src={getImageAbsoluteURI({
              imageUrl: workspace.logo,
              baseUrl: serverUrl,
            })}
            width="40"
            height="40"
            style={{ margin: '0 auto 8px' }}
            alt={i18n._('Workspace logo')}
          />
        )}
        {hasNewCopy && (
          <>
            <div style={label}>{i18n._('Workspace')}</div>
            <strong>{workspaceName}</strong>
            <div style={{ ...label, marginTop: 15 }}>
              {i18n._('Invited by')}
            </div>
            <div style={{ fontSize: 15 }}>
              {senderName !== sender.email && senderName + ' · '}
              <a style={{ color: '#075f59' }} href={'mailto:' + sender.email}>
                {sender.email}
              </a>
            </div>
          </>
        )}
      </NexoEmail>
    </I18nProvider>
  );
};

SendInviteLinkEmail.PreviewProps = {
  link: 'https://nexo.example/invite/123',
  workspace: { name: 'Atlas', logo: undefined },
  sender: { email: 'ana@atlas.example', firstName: 'Ana', lastName: 'Souza' },
  serverUrl: 'https://nexo.example',
  locale: 'pt-BR',
} satisfies SendInviteLinkEmailProps;

export default SendInviteLinkEmail;
