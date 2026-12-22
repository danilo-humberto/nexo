import { ApolloClient, InMemoryCache } from '@apollo/client';
import {
  ApolloProvider,
  skipToken,
  useMutation,
  useQuery,
} from '@apollo/client/react';
import { setupI18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import UploadHttpLink from 'apollo-upload-client/UploadHttpLink.mjs';
import { useId, useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { isValidUuid } from 'twenty-shared/utils';
import { Tag } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { AppErrorBoundary } from '@/error-handler/components/AppErrorBoundary';
import { AppFullScreenErrorFallback } from '@/error-handler/components/AppFullScreenErrorFallback';
import { OpenSupportTicketForm } from '@/support-ticket/components/OpenSupportTicketForm';
import { SUPPORT_TICKET_POLLING_OPTIONS } from '@/support-ticket/constants/supportTicketPollingOptions';
import {
  StyledSupportTicketError,
  StyledSupportTicketField,
  StyledSupportTicketForm,
  StyledSupportTicketPanel,
  StyledSupportTicketText,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  PUBLIC_SUPPORT_TICKET,
  PUBLIC_SUPPORT_TICKET_DESTINATIONS,
  REPLY_TO_PUBLIC_SUPPORT_TICKET,
  TRANSITION_PUBLIC_SUPPORT_TICKET,
} from '@/support-ticket/graphql/publicSupportTickets';
import { getPublicSupportTicketToken } from '@/support-ticket/utils/capturePublicSupportTicketToken';
import {
  SUPPORT_TICKET_STATUS_COLORS,
  useSupportTicketStatusLabels,
} from '@/support-ticket/hooks/useSupportTicketStatusLabels';
import { BaseThemeProvider } from '@/ui/theme/components/BaseThemeProvider';
import { REACT_APP_SERVER_BASE_URL } from '~/config';
import { messages } from '~/locales/generated/pt-BR';

const publicI18n = setupI18n({
  locale: 'pt-BR',
  messages: { 'pt-BR': messages },
});

const server = REACT_APP_SERVER_BASE_URL.replace(/\/$/, '');

const StyledPublicMain = styled.main`
  background: ${themeCssVariables.background.secondary};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  min-height: 100dvh;
  padding: clamp(16px, 5vw, 56px);
`;

const StyledPublicColumn = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  margin-inline: auto;
  max-width: 640px;
  min-width: 0;
`;

const StyledBrand = styled.div`
  align-items: center;
  display: flex;
  font-weight: ${themeCssVariables.font.weight.semiBold};
  gap: ${themeCssVariables.spacing[2]};
  justify-content: center;
`;

const StyledCard = styled(StyledSupportTicketPanel)`
  background: ${themeCssVariables.background.primary};
  gap: ${themeCssVariables.spacing[5]};
  padding: clamp(16px, 4vw, 32px);

  h1,
  h2,
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }

  h1 {
    font-size: ${themeCssVariables.font.size.xl};
  }
`;

const StyledActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[3]};
`;

const StyledMessages = styled.ol`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    border-inline-start: 2px solid ${themeCssVariables.border.color.medium};
    padding-inline-start: ${themeCssVariables.spacing[3]};
  }

  time {
    color: ${themeCssVariables.font.color.secondary};
    display: block;
  }
`;

const PublicOpening = ({ workspaceId }: { workspaceId: string }) => {
  const { t } = useLingui();
  const headingId = useId();
  const [receipt, setReceipt] = useState<string>();
  const { data, loading, error, refetch } = useQuery(
    PUBLIC_SUPPORT_TICKET_DESTINATIONS,
    {
      variables: { workspaceId },
      fetchPolicy: 'no-cache',
    },
  );
  const destinations = data?.publicSupportTicketDestinations ?? [];

  return (
    <StyledCard aria-labelledby={headingId}>
      <h1 id={headingId}>{receipt ? t`Chamado recebido` : t`Abrir chamado`}</h1>
      {receipt ? (
        <>
          <p role="status">{t`Enviaremos por e-mail um link para acompanhar este chamado.`}</p>
          <p>{t`Protocolo: ${receipt}`}</p>
          <StyledActions>
            <Button
              variant="outline"
              onClick={() => setReceipt(undefined)}
            >{t`Abrir outro chamado`}</Button>
          </StyledActions>
        </>
      ) : (
        <>
          {loading && !data && <p role="status">{t`Carregando setores…`}</p>}
          {error && (
            <StyledSupportTicketError role="alert">{t`Não foi possível carregar os setores.`}</StyledSupportTicketError>
          )}
          {!error && ((!loading && destinations.length === 0) || data) && (
            <OpenSupportTicketForm
              destinations={destinations}
              headingId={headingId}
              publicWorkspaceId={workspaceId}
              onDestinationsChanged={refetch}
              onCreated={setReceipt}
            />
          )}
          {!loading && !error && destinations.length === 0 && (
            <p>{t`Nenhum setor recebe chamados externos no momento.`}</p>
          )}
        </>
      )}
    </StyledCard>
  );
};

const PublicTracking = ({
  workspaceId,
  ticketId,
  token,
}: {
  workspaceId: string;
  ticketId: string;
  token: string;
}) => {
  const { i18n, t } = useLingui();
  const headingId = useId();
  const statusLabels = useSupportTicketStatusLabels();
  const validToken = /^[A-Za-z0-9_-]{43}$/.test(token);
  const variables = { workspaceId, ticketId };
  const context = { headers: { 'x-support-ticket-token': token } };
  const { data, loading, error, refetch } = useQuery(
    PUBLIC_SUPPORT_TICKET,
    validToken
      ? {
          variables,
          context,
          fetchPolicy: 'no-cache',
          ...SUPPORT_TICKET_POLLING_OPTIONS,
        }
      : skipToken,
  );
  const [reply, { loading: replying }] = useMutation(
    REPLY_TO_PUBLIC_SUPPORT_TICKET,
    { context },
  );
  const [transition, { loading: transitioning }] = useMutation(
    TRANSITION_PUBLIC_SUPPORT_TICKET,
    { context },
  );
  const [body, setBody] = useState('');
  const [message, setMessage] = useState('');
  const ticket = data?.publicSupportTicket;
  const busy = replying || transitioning;

  const submitReply = async () => {
    if (!body.trim() || busy) {
      return;
    }
    setMessage('');
    try {
      await reply({ variables: { ...variables, body } });
      setBody('');
      await refetch();
    } catch {
      setMessage(
        t`Não foi possível atualizar a conversa. Recarregue a página para conferir o envio.`,
      );
    }
  };

  const move = async (action: 'CLOSE' | 'REOPEN') => {
    setMessage('');
    try {
      await transition({ variables: { ...variables, action } });
      await refetch();
    } catch {
      setMessage(
        t`Não foi possível mudar o status. Recarregue a página para conferir o chamado.`,
      );
    }
  };

  const download = async (id: string, label: string) => {
    setMessage('');
    try {
      const response = await fetch(
        `${server}/public-support-tickets/${workspaceId}/${ticketId}/attachments/${id}`,
        {
          credentials: 'omit',
          cache: 'no-store',
          headers: context.headers,
        },
      );
      if (!response.ok) {
        setMessage(t`Não foi possível baixar o anexo.`);
        return;
      }

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');

      link.href = url;
      link.download = label;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setMessage(t`Não foi possível baixar o anexo.`);
    }
  };

  return (
    <StyledCard aria-labelledby={headingId}>
      <h1 id={headingId}>{ticket?.subject ?? t`Acompanhar chamado`}</h1>
      {loading && !ticket && <p role="status">{t`Carregando chamado…`}</p>}
      {(!validToken || error) && (
        <StyledSupportTicketError role="alert">{t`Não foi possível abrir o chamado. Confira o link recebido por e-mail.`}</StyledSupportTicketError>
      )}
      {ticket && validToken && !error && (
        <>
          <Tag color={SUPPORT_TICKET_STATUS_COLORS[ticket.status]}>
            {statusLabels[ticket.status]}
          </Tag>
          <StyledSupportTicketText>
            {ticket.description}
          </StyledSupportTicketText>
          {ticket.formSnapshot?.answers
            .flatMap(({ attachments }) => attachments ?? [])
            .map(({ id, label }) => (
              <StyledActions key={id}>
                <Button
                  variant="outline"
                  onClick={() => void download(id, label)}
                >
                  {label}
                </Button>
              </StyledActions>
            ))}
          <h2>{t`Conversa`}</h2>
          {ticket.messages.length === 0 && (
            <p>{t`Ainda não há mensagens neste chamado.`}</p>
          )}
          <StyledMessages>
            {ticket.messages.map(
              ({ revision, fromTeam, body: replyBody, createdAt }) => (
                <li key={revision}>
                  <strong>
                    {fromTeam ? t`Equipe de suporte` : t`Solicitante`}
                  </strong>
                  <time dateTime={createdAt}>
                    {i18n.date(new Date(createdAt), {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </time>
                  <StyledSupportTicketText>{replyBody}</StyledSupportTicketText>
                </li>
              ),
            )}
          </StyledMessages>
          {ticket.status !== 'CLOSED' && (
            <StyledSupportTicketForm
              onSubmit={(event) => {
                event.preventDefault();
                void submitReply();
              }}
            >
              <StyledSupportTicketField>
                {t`Resposta`}
                <textarea
                  required
                  maxLength={20000}
                  disabled={busy}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                />
              </StyledSupportTicketField>
              <StyledActions>
                <Button
                  type="submit"
                  variant="solid"
                  color="accent"
                  disabled={busy}
                >{t`Enviar resposta`}</Button>
              </StyledActions>
            </StyledSupportTicketForm>
          )}
          {ticket.status === 'RESOLVED' && (
            <StyledActions>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void move('REOPEN')}
              >{t`Reabrir chamado`}</Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void move('CLOSE')}
              >{t`Confirmar fechamento`}</Button>
            </StyledActions>
          )}
          {message && (
            <StyledSupportTicketError role="alert">
              {message}
            </StyledSupportTicketError>
          )}
        </>
      )}
    </StyledCard>
  );
};

export const PublicSupportTicketPage = () => (
  <I18nProvider i18n={publicI18n}>
    <PublicSupportTicketContent />
  </I18nProvider>
);

const PublicSupportTicketContent = () => {
  const { workspaceId, ticketId } = useParams();
  const { key: locationKey } = useLocation();
  const trackingToken = getPublicSupportTicketToken();
  const { t } = useLingui();
  const client = useMemo(
    () =>
      new ApolloClient({
        cache: new InMemoryCache(),
        link: new UploadHttpLink({
          uri: `${server}/metadata`,
          credentials: 'omit',
        }),
        queryDeduplication: false,
      }),
    [],
  );
  const valid = Boolean(
    workspaceId &&
    isValidUuid(workspaceId) &&
    (!ticketId || isValidUuid(ticketId)),
  );

  return (
    <BaseThemeProvider>
      <ApolloProvider client={client}>
        <AppErrorBoundary FallbackComponent={AppFullScreenErrorFallback}>
          <StyledPublicMain lang="pt-BR">
            <StyledPublicColumn>
              <StyledBrand>
                <img
                  src="/images/branding/nexo-mark.png"
                  width={24}
                  height={24}
                  alt=""
                />
                <span>{t`Nexo`}</span>
              </StyledBrand>
              {valid && workspaceId ? (
                ticketId ? (
                  <PublicTracking
                    key={`${workspaceId}/${ticketId}/${locationKey}`}
                    workspaceId={workspaceId}
                    ticketId={ticketId}
                    token={trackingToken}
                  />
                ) : (
                  <PublicOpening key={workspaceId} workspaceId={workspaceId} />
                )
              ) : (
                <StyledCard>
                  <StyledSupportTicketError role="alert">{t`Este endereço da central de chamados é inválido.`}</StyledSupportTicketError>
                </StyledCard>
              )}
            </StyledPublicColumn>
          </StyledPublicMain>
        </AppErrorBoundary>
      </ApolloProvider>
    </BaseThemeProvider>
  );
};
