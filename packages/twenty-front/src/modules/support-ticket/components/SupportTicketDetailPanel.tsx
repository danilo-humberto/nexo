import { skipToken, useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useEffect, useId, useRef, useState } from 'react';
import { SESSION_COOKIE_OPT_IN_HEADER_NAME } from 'twenty-shared/constants';
import { doNotTranslate } from 'twenty-shared/i18n';
import { IconPaperclip, IconSend } from 'twenty-ui/icon';
import { Avatar, Tag } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

import {
  StyledSupportTicketBar,
  StyledSupportTicketError,
  StyledSupportTicketField,
  StyledSupportTicketForm,
  StyledSupportTicketPanel,
  StyledSupportTicketStack,
  StyledSupportTicketText,
  StyledTicketChat,
  StyledTicketChatAuthor,
  StyledTicketChatFooter,
  StyledTicketChatHeader,
  StyledTicketChatMessage,
  StyledTicketChatMessages,
  StyledTicketDetails,
  StyledTicketDisclosure,
  StyledTicketFieldRow,
  StyledTicketFields,
  StyledTicketSectionTitle,
  StyledTicketSplitLayout,
  StyledTicketSubject,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  FORWARD_SUPPORT_TICKET,
  REPLY_TO_SUPPORT_TICKET,
  SET_SUPPORT_TICKET_ASSIGNEE,
  SET_SUPPORT_TICKET_DUE_DATE,
  SUPPORT_TICKET_CANDIDATES,
  SUPPORT_TICKET_DETAIL,
  TRANSITION_SUPPORT_TICKET,
  type SupportTicketAccess,
  type SupportTicketAction,
  type SupportTicketDestination,
  type SupportTicketDetail,
} from '@/support-ticket/graphql/supportTickets';
import {
  SUPPORT_TICKET_STATUS_COLORS,
  useSupportTicketStatusLabels,
} from '@/support-ticket/hooks/useSupportTicketStatusLabels';
import { getSupportTicketMoves } from '@/support-ticket/utils/getSupportTicketMoves';
import { useSupportTicketMetadata } from '@/support-ticket/hooks/useSupportTicketMetadata';

const StyledResponse = styled.div`
  border-bottom: 1px solid ${themeCssVariables.border.color.medium};
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  padding-bottom: ${themeCssVariables.spacing[3]};

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }
`;

const downloadFile = async (
  ticketId: string,
  fileId: string,
  label: string,
) => {
  const response = await fetch(
    `${REACT_APP_SERVER_BASE_URL.replace(/\/$/, '')}/support-tickets/${encodeURIComponent(ticketId)}/attachments/${encodeURIComponent(fileId)}`,
    {
      credentials: 'include',
      headers: { [SESSION_COOKIE_OPT_IN_HEADER_NAME]: '1' },
    },
  );
  if (!response.ok) {
    throw new Error(doNotTranslate('Attachment download failed'));
  }
  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = label;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
};

type SupportTicketDetailPanelProps = {
  ticketId: string;
  access: SupportTicketAccess;
  destinations: SupportTicketDestination[];
  showSplitLayout: boolean;
  onChanged: (detail: SupportTicketDetail) => void;
};

const SupportTicketDetailContent = ({
  detail,
  access,
  destinations,
  showSplitLayout,
  onChanged,
  onDetail,
}: Omit<SupportTicketDetailPanelProps, 'ticketId'> & {
  detail: SupportTicketDetail;
  onDetail: (detail: SupportTicketDetail) => void;
}) => {
  const { i18n, t } = useLingui();
  const statusLabels = useSupportTicketStatusLabels();
  const getMetadata = useSupportTicketMetadata();
  const [setDueDate] = useMutation(SET_SUPPORT_TICKET_DUE_DATE, {
    context: { skipRetry: true },
  });
  const [dueDateDraft, setDueDateDraft] = useState(detail.ticket.dueDate ?? '');
  useEffect(() => {
    setDueDateDraft(detail.ticket.dueDate ?? '');
  }, [detail.ticket.dueDate]);
  const [body, setBody] = useState('');
  const [forwardSectorId, setForwardSectorId] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState('');
  const chatHeadingId = useId();
  const chatMessagesRef = useRef<HTMLDivElement>(null);
  const { ticket, events, assigneeUserWorkspaceIds } = detail;
  const chatEvents = events.filter(
    ({ kind }) => kind === 'REQUESTER_REPLIED' || kind === 'TEAM_REPLIED',
  );
  const latestChatRevision = chatEvents.at(-1)?.revision;
  useEffect(() => {
    const chatMessages = chatMessagesRef.current;
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }, [latestChatRevision]);
  const canAttend = access.isAdmin || ticket.sectorId === access.sectorId;
  const isClosed = ticket.status === 'CLOSED';
  const canChangeTeam = canAttend && !isClosed;

  const {
    data: candidates,
    loading: isLoadingCandidates,
    error: candidatesError,
  } = useQuery(
    SUPPORT_TICKET_CANDIDATES,
    canChangeTeam
      ? { variables: { ticketId: ticket.id }, fetchPolicy: 'no-cache' }
      : skipToken,
  );
  const [reply] = useMutation(REPLY_TO_SUPPORT_TICKET, {
    context: { skipRetry: true },
  });
  const [transition] = useMutation(TRANSITION_SUPPORT_TICKET, {
    context: { skipRetry: true },
  });
  const [forward] = useMutation(FORWARD_SUPPORT_TICKET, {
    context: { skipRetry: true },
  });
  const [assign] = useMutation(SET_SUPPORT_TICKET_ASSIGNEE, {
    context: { skipRetry: true },
  });

  const actionLabels: Record<SupportTicketAction, string> = {
    START: t`Iniciar atendimento`,
    WAIT_FOR_REQUESTER: t`Aguardar solicitante`,
    RESOLVE: t`Marcar como resolvido`,
    CLOSE: t`Fechar chamado`,
    REOPEN: t`Reabrir chamado`,
  };
  const updates = getSupportTicketMoves(ticket, access).map(({ action }) => ({
    action,
    label: actionLabels[action],
  }));

  const apply = async (
    action: () => Promise<SupportTicketDetail | undefined>,
  ) => {
    setIsWorking(true);
    setMessage('');
    try {
      const updated = await action();
      if (updated) {
        onDetail(updated);
        onChanged(updated);
      }
    } catch {
      setMessage(
        t`Não foi possível concluir a ação. Confira o chamado e tente novamente.`,
      );
    } finally {
      setIsWorking(false);
    }
  };

  const sectorName =
    destinations.find(({ id }) => id === ticket.sectorId)?.name ??
    t`Setor inativo`;
  const answers = detail.formSnapshot?.answers.map((answer) => {
    const value = answer.attachments?.map(({ id, label }) => (
      <Button
        key={id}
        type="button"
        variant="link"
        startIcon={showSplitLayout ? <IconPaperclip /> : undefined}
        onClick={() => {
          void downloadFile(ticket.id, id, label).catch(() =>
            setMessage(t`Não foi possível baixar o anexo.`),
          );
        }}
      >
        {label}
      </Button>
    )) ?? (
      <StyledSupportTicketText>
        {answer.selectedOptions?.map(({ label }) => label).join(', ') ??
          String(answer.value)}
      </StyledSupportTicketText>
    );
    return showSplitLayout ? (
      <StyledTicketFieldRow key={answer.fieldId}>
        <dt>{answer.label}</dt>
        <dd>{value}</dd>
      </StyledTicketFieldRow>
    ) : (
      <StyledResponse key={answer.fieldId}>
        <strong>{answer.label}</strong>
        {value}
      </StyledResponse>
    );
  });

  const hasAttendance = updates.length > 0 || canChangeTeam;
  const attendance = (
    <StyledSupportTicketStack>
      <StyledSupportTicketBar>
        {updates.map(({ action, label }) => (
          <Button
            key={action}
            type="button"
            variant="outline"
            disabled={isWorking}
            onClick={() => {
              void apply(
                async () =>
                  (
                    await transition({
                      variables: { ticketId: ticket.id, action },
                    })
                  ).data?.transitionSupportTicket,
              );
            }}
          >
            {label}
          </Button>
        ))}
      </StyledSupportTicketBar>
      {canChangeTeam && (
        <>
          <fieldset>
            <legend>{t`Responsáveis`}</legend>
            {isLoadingCandidates && (
              <p role="status">{t`Carregando responsáveis…`}</p>
            )}
            {candidatesError && (
              <p role="alert">{t`Não foi possível carregar os responsáveis.`}</p>
            )}
            {candidates?.supportTicketAssigneeCandidates.length === 0 && (
              <p>{t`Nenhum membro vinculado ao setor.`}</p>
            )}
            {candidates?.supportTicketAssigneeCandidates.map(
              ({ userWorkspaceId, displayName }) => (
                <div key={userWorkspaceId}>
                  <label>
                    <input
                      type="checkbox"
                      checked={assigneeUserWorkspaceIds.includes(
                        userWorkspaceId,
                      )}
                      disabled={isWorking}
                      onChange={(event) => {
                        const assigned = event.target.checked;
                        void apply(async () => {
                          const result = (
                            await assign({
                              variables: {
                                ticketId: ticket.id,
                                assigneeUserWorkspaceId: userWorkspaceId,
                                assigned,
                                expectedRevision: ticket.revision,
                              },
                            })
                          ).data?.setSupportTicketAssignee;
                          if (result && !result.applied) {
                            setMessage(
                              t`O chamado foi atualizado. Confira os responsáveis e tente novamente.`,
                            );
                          }
                          return result?.detail;
                        });
                      }}
                    />
                    {displayName || t`Membro do setor`}
                  </label>
                </div>
              ),
            )}
          </fieldset>
          {destinations.some(({ id }) => id !== ticket.sectorId) && (
            <StyledSupportTicketForm
              onSubmit={(event) => {
                event.preventDefault();
                if (forwardSectorId) {
                  void apply(async () => {
                    const result = (
                      await forward({
                        variables: {
                          ticketId: ticket.id,
                          sectorId: forwardSectorId,
                        },
                      })
                    ).data?.forwardSupportTicket;
                    if (result) {
                      setForwardSectorId('');
                    }
                    return result;
                  });
                }
              }}
            >
              <StyledSupportTicketField>
                {t`Encaminhar ao setor`}
                <select
                  required
                  disabled={isWorking}
                  value={forwardSectorId}
                  onChange={(event) => setForwardSectorId(event.target.value)}
                >
                  <option value="">{t`Selecione um setor`}</option>
                  {destinations
                    .filter(({ id }) => id !== ticket.sectorId)
                    .map(({ id, name }) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                </select>
              </StyledSupportTicketField>
              <div>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={isWorking || !forwardSectorId}
                >{t`Encaminhar chamado`}</Button>
              </div>
            </StyledSupportTicketForm>
          )}
        </>
      )}
    </StyledSupportTicketStack>
  );

  const renderHistoryEvent = (event: SupportTicketDetail['events'][number]) => {
    const labels = {
      OPENED: t`Chamado aberto`,
      REQUESTER_REPLIED: t`Resposta do solicitante`,
      TEAM_REPLIED: t`Resposta da equipe`,
      STATUS_CHANGED: statusLabels[event.status],
      FORWARDED: t`Chamado encaminhado`,
      ASSIGNED: t`Responsável adicionado`,
      UNASSIGNED: t`Responsável removido`,
      DUE_DATE_CHANGED: t`Vencimento atualizado`,
    };
    return (
      <StyledResponse key={event.revision}>
        <StyledSupportTicketBar>
          <strong>{labels[event.kind]}</strong>
          <time dateTime={event.createdAt}>
            {new Date(event.createdAt).toLocaleString()}
          </time>
        </StyledSupportTicketBar>
        {event.body && (
          <StyledSupportTicketText>{event.body}</StyledSupportTicketText>
        )}
        {event.kind === 'FORWARDED' && (
          <span>
            {destinations.find(({ id }) => id === event.sectorId)?.name ??
              t`Setor inativo`}
          </span>
        )}
      </StyledResponse>
    );
  };

  const replyForm = !isClosed && (
    <StyledSupportTicketForm
      onSubmit={(event) => {
        event.preventDefault();
        if (body.trim()) {
          void apply(async () => {
            const result = (
              await reply({ variables: { ticketId: ticket.id, body } })
            ).data?.replyToSupportTicket;
            if (result) {
              setBody('');
            }
            return result;
          });
        }
      }}
    >
      <StyledSupportTicketField>
        {!showSplitLayout && t`Resposta`}
        <textarea
          aria-label={showSplitLayout ? t`Resposta` : undefined}
          placeholder={showSplitLayout ? t`Escreva uma resposta…` : undefined}
          required
          rows={showSplitLayout ? 2 : 4}
          maxLength={20000}
          value={body}
          disabled={isWorking}
          onChange={(event) => setBody(event.target.value)}
        />
      </StyledSupportTicketField>
      <div>
        <Button
          type="submit"
          variant="solid"
          color="accent"
          startIcon={showSplitLayout ? <IconSend /> : undefined}
          disabled={isWorking || !body.trim()}
        >{t`Enviar resposta`}</Button>
      </div>
    </StyledSupportTicketForm>
  );
  const feedback = message && (
    <StyledSupportTicketError role="alert">{message}</StyledSupportTicketError>
  );

  if (showSplitLayout) {
    const activityEvents = events.filter(
      ({ kind }) => kind !== 'REQUESTER_REPLIED' && kind !== 'TEAM_REPLIED',
    );
    const chatDateTimeFormat = new Intl.DateTimeFormat(i18n.locale, {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    return (
      <>
        {feedback}
        <StyledTicketSplitLayout>
          <StyledTicketDetails>
            <StyledSupportTicketStack>
              <StyledTicketSubject>{ticket.subject}</StyledTicketSubject>
              <div>
                <Tag color={SUPPORT_TICKET_STATUS_COLORS[ticket.status]}>
                  {statusLabels[ticket.status]}
                </Tag>
              </div>
            </StyledSupportTicketStack>
            <StyledSupportTicketStack>
              <StyledTicketSectionTitle>{t`Dados do chamado`}</StyledTicketSectionTitle>
              <StyledTicketFields>
                {getMetadata(ticket).map(({ label, value }) => (
                  <StyledTicketFieldRow key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </StyledTicketFieldRow>
                ))}
                <StyledTicketFieldRow>
                  <dt>{t`Descrição`}</dt>
                  <dd>
                    <StyledSupportTicketText>
                      {ticket.description}
                    </StyledSupportTicketText>
                  </dd>
                </StyledTicketFieldRow>
                <StyledTicketFieldRow>
                  <dt>{t`Setor`}</dt>
                  <dd>{sectorName}</dd>
                </StyledTicketFieldRow>
                {answers}
              </StyledTicketFields>
            </StyledSupportTicketStack>
            {hasAttendance && (
              <StyledTicketDisclosure>
                <summary>{t`Atendimento`}</summary>
                {attendance}
                {canChangeTeam && (
                  <StyledSupportTicketForm
                    onSubmit={(event) => {
                      event.preventDefault();
                      void apply(async () => {
                        const result = (
                          await setDueDate({
                            variables: {
                              ticketId: ticket.id,
                              dueDate: dueDateDraft || null,
                              expectedRevision: ticket.revision,
                            },
                          })
                        ).data?.setSupportTicketDueDate;
                        if (result && !result.applied) {
                          setMessage(
                            t`O chamado foi atualizado. Confira os dados e tente novamente.`,
                          );
                        }
                        return result?.detail;
                      });
                    }}
                  >
                    <StyledSupportTicketField>
                      {t`Vencimento`}
                      <input
                        type="date"
                        value={dueDateDraft}
                        disabled={isWorking}
                        onChange={(event) =>
                          setDueDateDraft(event.target.value)
                        }
                      />
                    </StyledSupportTicketField>
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={
                        isWorking || dueDateDraft === (ticket.dueDate ?? '')
                      }
                    >{t`Salvar vencimento`}</Button>
                  </StyledSupportTicketForm>
                )}
              </StyledTicketDisclosure>
            )}
            {activityEvents.length > 0 && (
              <StyledTicketDisclosure>
                <summary>{t`Histórico`}</summary>
                <StyledSupportTicketStack>
                  {activityEvents.map(renderHistoryEvent)}
                </StyledSupportTicketStack>
              </StyledTicketDisclosure>
            )}
          </StyledTicketDetails>
          <StyledTicketChat aria-labelledby={chatHeadingId}>
            <StyledTicketChatHeader
              id={chatHeadingId}
            >{t`Chat`}</StyledTicketChatHeader>
            <StyledTicketChatMessages
              aria-labelledby={chatHeadingId}
              ref={chatMessagesRef}
              role="log"
              tabIndex={0}
            >
              {chatEvents.length === 0 && (
                <StyledSupportTicketText>{t`Ainda não há mensagens neste chamado.`}</StyledSupportTicketText>
              )}
              {chatEvents.map((event) => {
                const author =
                  event.kind === 'TEAM_REPLIED'
                    ? t`Equipe de suporte`
                    : t`Solicitante`;

                return (
                  <StyledTicketChatMessage key={event.revision}>
                    <Avatar aria-hidden="true" name={author} size="md" />
                    <div>
                      <StyledTicketChatAuthor>
                        <strong>{author}</strong>
                        <time dateTime={event.createdAt}>
                          {chatDateTimeFormat.format(new Date(event.createdAt))}
                        </time>
                      </StyledTicketChatAuthor>
                      <StyledSupportTicketText>
                        {event.body}
                      </StyledSupportTicketText>
                    </div>
                  </StyledTicketChatMessage>
                );
              })}
            </StyledTicketChatMessages>
            {!isClosed && (
              <StyledTicketChatFooter>{replyForm}</StyledTicketChatFooter>
            )}
          </StyledTicketChat>
        </StyledTicketSplitLayout>
      </>
    );
  }

  return (
    <>
      <StyledSupportTicketPanel>
        <StyledSupportTicketBar>
          <h2>{ticket.subject}</h2>
          <span>{statusLabels[ticket.status]}</span>
        </StyledSupportTicketBar>
        <span>{sectorName}</span>
        <StyledSupportTicketText>{ticket.description}</StyledSupportTicketText>
        {answers}
      </StyledSupportTicketPanel>
      {hasAttendance && (
        <StyledSupportTicketPanel>
          <h3>{t`Atendimento`}</h3>
          {attendance}
        </StyledSupportTicketPanel>
      )}
      <StyledSupportTicketPanel>
        <h3>{t`Histórico`}</h3>
        {events.map(renderHistoryEvent)}
        {replyForm}
      </StyledSupportTicketPanel>
      {feedback}
    </>
  );
};

export const SupportTicketDetailPanel = ({
  ticketId,
  access,
  destinations,
  showSplitLayout,
  onChanged,
}: SupportTicketDetailPanelProps) => {
  const { t } = useLingui();
  const { data, loading, error } = useQuery(SUPPORT_TICKET_DETAIL, {
    variables: { ticketId },
    fetchPolicy: 'no-cache',
  });
  const [changedDetail, setChangedDetail] = useState<SupportTicketDetail>();
  const detail = changedDetail ?? data?.supportTicket;
  if (loading) {
    return <p role="status">{t`Carregando chamado…`}</p>;
  }
  if (error || !detail) {
    return (
      <StyledSupportTicketError role="alert">{t`Não foi possível acessar este chamado.`}</StyledSupportTicketError>
    );
  }
  return (
    <SupportTicketDetailContent
      detail={detail}
      access={access}
      destinations={destinations}
      showSplitLayout={showSplitLayout}
      onChanged={onChanged}
      onDetail={setChangedDetail}
    />
  );
};
