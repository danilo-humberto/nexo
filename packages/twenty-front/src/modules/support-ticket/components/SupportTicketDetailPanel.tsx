import { skipToken, useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useEffect, useId, useRef, useState } from 'react';
import { SESSION_COOKIE_OPT_IN_HEADER_NAME } from 'twenty-shared/constants';
import { doNotTranslate } from 'twenty-shared/i18n';
import {
  IconHeadphones,
  IconCalendar,
  IconClock,
  IconUser,
  IconStack2,
  IconMessage,
  IconPlayerPlay,
  IconHistory,
  IconDeviceDesktop,
  IconFileText,
  IconFile,
  IconDownload,
  IconPaperclip,
  IconChevronDown,
  IconShare,
  IconAdjustments,
} from 'twenty-ui/icon';
import { TicketComposer, TicketMessage } from './TicketComposer';
import { Avatar, Tag } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

import {
  StyledSupportTicketBar,
  StyledSupportTicketError,
  StyledSupportTicketField,
  StyledSupportTicketForm,
  StyledTicketWorkspace,
  StyledTicketCard,
  StyledTicketToolbar,
  StyledTicketHeading,
  StyledTicketEmpty,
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
import { useTicketToday } from '@/support-ticket/hooks/useTicketToday';
import { getTicketGroup } from '@/support-ticket/utils/getTicketGroup';
import { SUPPORT_TICKET_POLLING_OPTIONS } from '@/support-ticket/constants/supportTicketPollingOptions';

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
  movedDetail?: SupportTicketDetail;
  compact?: boolean;
  showSplitLayout: boolean;
  onChanged: (detail: SupportTicketDetail) => void;
};

const SupportTicketDetailContent = ({
  detail,
  access,
  destinations,
  compact,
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
  const today = useTicketToday();
  const isLate = getTicketGroup(ticket, today) === 'late';
  const assigneeMenuRef = useRef<HTMLDetailsElement>(null);
  const assignmentQueue = useRef<
    { assigneeUserWorkspaceId: string; assigned: boolean }[]
  >([]);
  const [draftAssignees, setDraftAssignees] = useState<string[] | null>(null);

  useEffect(() => {
    const closeOutside = (event: Event) => {
      const menu = assigneeMenuRef.current;
      if (menu?.open && !event.composedPath().includes(menu)) {
        menu.open = false;
      }
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('focusin', closeOutside, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('focusin', closeOutside, true);
    };
  }, []);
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

  const changeAssignee = async (id: string, assigned: boolean) => {
    setDraftAssignees((draft) => {
      const ids = draft ?? assigneeUserWorkspaceIds;
      return assigned ? [...ids, id] : ids.filter((current) => current !== id);
    });
    const queue = assignmentQueue.current;
    queue.push({ assigneeUserWorkspaceId: id, assigned });
    if (queue.length > 1) return;

    // Each assignment must use the revision returned by the previous one.
    let expectedRevision = ticket.revision;
    while (queue.length) {
      let applied = false;
      await apply(async () => {
        const result = (
          await assign({
            variables: { ticketId: ticket.id, ...queue[0], expectedRevision },
          })
        ).data?.setSupportTicketAssignee;
        if (!result?.applied) {
          setMessage(
            t`O chamado foi atualizado. Confira os responsáveis e tente novamente.`,
          );
        } else {
          applied = true;
          expectedRevision = result.detail.ticket.revision;
        }
        return result?.detail;
      });
      if (!applied) {
        queue.length = 0;
        break;
      }
      queue.shift();
    }
    setDraftAssignees(null);
  };

  const sectorName =
    destinations.find(({ id }) => id === ticket.sectorId)?.name ??
    t`Setor inativo`;
  const answers = detail.formSnapshot?.answers ?? [];
  const files = answers.flatMap((answer) =>
    (answer.attachments ?? []).map((file) => ({
      ...file,
      field: answer.label,
    })),
  );
  const [requester, opened, due, responsible] = getMetadata(ticket);
  const start = updates.find(({ action }) => action === 'START');
  const otherActions = updates.filter(({ action }) => action !== 'START');
  const changeStatus = (action: SupportTicketAction) => {
    void apply(
      async () =>
        (
          await transition({
            variables: { ticketId: ticket.id, action },
          })
        ).data?.transitionSupportTicket,
    );
  };
  const download = (id: string, label: string) => {
    void downloadFile(ticket.id, id, label).catch(() =>
      setMessage(t`Não foi possível baixar o anexo.`),
    );
  };
  const sendReply = () => {
    if (!body.trim() || isWorking) return;
    void apply(async () => {
      const result = (await reply({ variables: { ticketId: ticket.id, body } }))
        .data?.replyToSupportTicket;
      if (result) setBody('');
      return result;
    });
  };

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
          {ticket.requesterUserId && event.actorName && (
            <span>{event.actorName}</span>
          )}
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

  const activityEvents = events.filter(
    ({ kind }) => kind !== 'REQUESTER_REPLIED' && kind !== 'TEAM_REPLIED',
  );
  const chatDateTimeFormat = new Intl.DateTimeFormat(i18n.locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const replyForm = (
    <TicketComposer
      body={body}
      onChange={setBody}
      disabled={isWorking}
      onSend={sendReply}
      files={files}
    />
  );
  const toolbar = (
    <StyledTicketToolbar>
      <StyledTicketSectionTitle>
        <IconStack2 />
        {t`Atendimento`}
      </StyledTicketSectionTitle>
      {canChangeTeam && (
        <>
          <div>
            <span>
              <IconUser size={17} />
              {t`Responsáveis`}
            </span>
            <details
              ref={assigneeMenuRef}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector('summary')?.focus();
                }
              }}
            >
              <summary>
                <span>
                  {assigneeUserWorkspaceIds.length
                    ? responsible.value
                    : t`Selecione os responsáveis`}
                </span>
                <IconChevronDown size={16} />
              </summary>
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
                    <label key={userWorkspaceId}>
                      <input
                        type="checkbox"
                        checked={(
                          draftAssignees ?? assigneeUserWorkspaceIds
                        ).includes(userWorkspaceId)}
                        disabled={isWorking && draftAssignees === null}
                        onChange={(event) => {
                          void changeAssignee(
                            userWorkspaceId,
                            event.target.checked,
                          );
                        }}
                      />
                      {displayName || t`Membro do setor`}
                    </label>
                  ),
                )}
              </fieldset>
            </details>
          </div>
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
                <span>
                  <IconShare size={17} />
                  {t`Encaminhar ao setor`}
                </span>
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
              {forwardSectorId && (
                <div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={isWorking || !forwardSectorId}
                  >{t`Encaminhar chamado`}</Button>
                </div>
              )}
            </StyledSupportTicketForm>
          )}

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
              <span>
                <IconCalendar size={17} />
                {t`Vencimento`}
              </span>
              <input
                type="date"
                value={dueDateDraft}
                disabled={isWorking}
                onChange={(event) => setDueDateDraft(event.target.value)}
              />
            </StyledSupportTicketField>
            {dueDateDraft !== (ticket.dueDate ?? '') && (
              <Button
                type="submit"
                variant="outline"
                disabled={isWorking || dueDateDraft === (ticket.dueDate ?? '')}
              >{t`Salvar vencimento`}</Button>
            )}
          </StyledSupportTicketForm>
        </>
      )}
      {otherActions.length > 0 && (
        <StyledSupportTicketField>
          <span>
            <IconAdjustments size={17} />
            {t`Ações`}
          </span>
          <select
            value=""
            disabled={isWorking}
            onChange={(e) => {
              const move = otherActions.find(
                ({ action }) => action === e.target.value,
              );
              if (move) changeStatus(move.action);
            }}
          >
            <option value="" disabled>{t`Selecionar ação`}</option>
            {otherActions.map(({ action, label }) => (
              <option key={action} value={action}>
                {label}
              </option>
            ))}
          </select>
        </StyledSupportTicketField>
      )}
    </StyledTicketToolbar>
  );
  return (
    <StyledTicketWorkspace data-compact={compact} data-split={showSplitLayout}>
      {message && (
        <StyledSupportTicketError role="alert">
          {message}
        </StyledSupportTicketError>
      )}
      <StyledTicketHeading>
        <IconHeadphones size={30} />
        <div>
          <StyledTicketSubject>{ticket.subject}</StyledTicketSubject>
          <div>
            {compact && (
              <>
                <span>
                  <IconUser size={17} />
                  {requester.label}: {requester.value}
                </span>
                <span>
                  <IconStack2 size={17} />
                  {t`Setor`}: {sectorName}
                </span>
              </>
            )}
            <span>
              <IconCalendar size={17} />
              {t`Aberto em`} {opened.value}
            </span>
            <span>
              <IconUser size={17} />
              {responsible.label}: {responsible.value}
            </span>
            <span data-overdue={isLate || undefined}>
              {isLate ? <IconClock size={17} /> : <IconCalendar size={17} />}
              {due.label}: {due.value}
              {isLate && <strong>{t`Em atraso`}</strong>}
            </span>
          </div>
        </div>
        <Tag color={SUPPORT_TICKET_STATUS_COLORS[ticket.status]}>
          {statusLabels[ticket.status]}
        </Tag>
        {start && (
          <button
            className="primary"
            type="button"
            disabled={isWorking}
            onClick={() => changeStatus(start.action)}
          >
            <IconPlayerPlay size={18} />
            {start.label}
          </button>
        )}
      </StyledTicketHeading>
      {(canChangeTeam || otherActions.length > 0) &&
        (compact ? (
          <details>
            <summary>{t`Atendimento`}</summary>
            {toolbar}
          </details>
        ) : (
          toolbar
        ))}
      <StyledTicketSplitLayout>
        <StyledTicketDetails>
          <StyledTicketCard>
            <StyledTicketSectionTitle>
              <IconFileText />
              {t`Descrição`}
            </StyledTicketSectionTitle>
            <StyledSupportTicketText>
              {ticket.description}
            </StyledSupportTicketText>
          </StyledTicketCard>
          {(!compact || answers.length > 0 || ticket.requesterEmail) && (
            <StyledTicketCard>
              <StyledTicketSectionTitle>
                <IconDeviceDesktop />
                {t`Dados técnicos`}
              </StyledTicketSectionTitle>
              <StyledTicketFields>
                <StyledTicketFieldRow>
                  <dt>{requester.label}</dt>
                  <dd>
                    {ticket.requesterEmail && !ticket.requesterName
                      ? t`Usuário externo`
                      : requester.value}
                  </dd>
                </StyledTicketFieldRow>
                {ticket.requesterEmail && (
                  <StyledTicketFieldRow>
                    <dt>{t`E-mail`}</dt>
                    <dd>{ticket.requesterEmail}</dd>
                  </StyledTicketFieldRow>
                )}
                <StyledTicketFieldRow>
                  <dt>{t`Setor`}</dt>
                  <dd>{sectorName}</dd>
                </StyledTicketFieldRow>
                {answers
                  .filter((answer) => !answer.attachments?.length)
                  .map((answer) => (
                    <StyledTicketFieldRow key={answer.fieldId}>
                      <dt>{answer.label}</dt>
                      <dd>
                        <StyledSupportTicketText>
                          {answer.selectedOptions
                            ?.map(({ label }) => label)
                            .join(', ') ?? String(answer.value ?? '')}
                        </StyledSupportTicketText>
                      </dd>
                    </StyledTicketFieldRow>
                  ))}
              </StyledTicketFields>
            </StyledTicketCard>
          )}
          {files.length > 0 && (
            <StyledTicketCard>
              <StyledTicketSectionTitle>
                <IconPaperclip />
                {t`Anexos`}
              </StyledTicketSectionTitle>
              {files.map(({ id, label, field }) => (
                <button
                  key={id}
                  type="button"
                  title={field}
                  onClick={() => download(id, label)}
                >
                  <IconFile size={19} />
                  {label}
                  <small>{field}</small>
                  <IconDownload size={19} />
                </button>
              ))}
            </StyledTicketCard>
          )}
          {activityEvents.length > 0 && (
            <StyledTicketDisclosure>
              <summary>
                <IconHistory />
                {t`Histórico`}
                <IconChevronDown size={16} />
              </summary>
              {activityEvents.map(renderHistoryEvent)}
            </StyledTicketDisclosure>
          )}
        </StyledTicketDetails>
        <StyledTicketChat aria-labelledby={chatHeadingId}>
          <StyledTicketChatHeader id={chatHeadingId}>
            <IconMessage />
            {t`Chat`}
          </StyledTicketChatHeader>
          <StyledTicketChatMessages
            aria-labelledby={chatHeadingId}
            ref={chatMessagesRef}
            role="log"
            tabIndex={0}
          >
            {chatEvents.length === 0 && (
              <StyledTicketEmpty>
                <svg
                  aria-hidden="true"
                  width="184"
                  height="104"
                  viewBox="0 0 184 104"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    strokeDasharray="4 7"
                    d="M6 86C54 113 80 48 48 66S84 130 127 68"
                  />
                  <path d="M106 45L168 18L148 73L128 58L123 70L122 54L168 18L128 58M122 54L106 45M169 9L171 2M175 13L182 10" />
                </svg>
                <strong>{t`Ainda não há mensagens neste chamado.`}</strong>
                {!isClosed && (
                  <span>
                    {start
                      ? t`Inicie o atendimento para registrar a comunicação com o solicitante.`
                      : t`Escreva uma resposta para iniciar a conversa.`}
                  </span>
                )}
              </StyledTicketEmpty>
            )}
            {chatEvents.map((event) => {
              const role =
                event.kind === 'TEAM_REPLIED'
                  ? t`Equipe de suporte`
                  : t`Solicitante`;
              const author = ticket.requesterUserId
                ? event.actorName
                : event.kind === 'REQUESTER_REPLIED' && ticket.requesterName;

              return (
                <StyledTicketChatMessage key={event.revision}>
                  <Avatar aria-hidden="true" name={author || role} size="md" />
                  <div>
                    <StyledTicketChatAuthor>
                      <strong>{author || role}</strong>
                      {author && <span>· {role}</span>}
                      <time dateTime={event.createdAt}>
                        {chatDateTimeFormat.format(new Date(event.createdAt))}
                      </time>
                    </StyledTicketChatAuthor>
                    <TicketMessage
                      body={event.body ?? ''}
                      files={files}
                      onDownload={download}
                    />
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
    </StyledTicketWorkspace>
  );
};

export const SupportTicketDetailPanel = ({
  movedDetail,
  ticketId,
  access,
  destinations,
  compact,
  showSplitLayout,
  onChanged,
}: SupportTicketDetailPanelProps) => {
  const { t } = useLingui();
  const { data, loading, error } = useQuery(SUPPORT_TICKET_DETAIL, {
    variables: { ticketId },
    fetchPolicy: 'no-cache',
    ...SUPPORT_TICKET_POLLING_OPTIONS,
  });
  const [changedDetail, setChangedDetail] = useState<SupportTicketDetail>();
  const fetched = data?.supportTicket;
  const current =
    changedDetail?.ticket.id === ticketId &&
    (!fetched || changedDetail.ticket.revision >= fetched.ticket.revision)
      ? changedDetail
      : fetched;
  // Keep an in-progress reply mounted when a card changes columns.
  const detail =
    current &&
    movedDetail?.ticket.id === ticketId &&
    movedDetail.ticket.revision > current.ticket.revision
      ? movedDetail
      : current;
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
      compact={compact}
      showSplitLayout={showSplitLayout}
      onChanged={onChanged}
      onDetail={setChangedDetail}
    />
  );
};
