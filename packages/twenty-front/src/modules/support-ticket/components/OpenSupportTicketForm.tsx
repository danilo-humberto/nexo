import { CombinedGraphQLErrors } from '@apollo/client';
import { skipToken, useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useState } from 'react';
import {
  rebaseSupportTicketFormDraft,
  SUPPORT_TICKET_ATTACHMENT_MAX_BYTES,
  SUPPORT_TICKET_ATTACHMENT_MAX_COUNT,
  type SupportTicketFormAnswer,
  type SupportTicketForm,
  validateSupportTicketFormSubmission,
} from 'twenty-shared/support-ticket-form';
import { IconHierarchy } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { SupportTicketCustomField } from '@/support-ticket/components/SupportTicketCustomField';
import {
  StyledSupportTicketError,
  StyledSupportTicketField,
  StyledSupportTicketForm,
  StyledTicketRequiredMark,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  OPEN_SUPPORT_TICKET,
  SUPPORT_TICKET_FORM,
  type SupportTicketDestination,
} from '@/support-ticket/graphql/supportTickets';

import {
  OPEN_PUBLIC_SUPPORT_TICKET,
  PUBLIC_SUPPORT_TICKET_FORM,
} from '@/support-ticket/graphql/publicSupportTickets';

import { getPublicSupportTicketSubmission } from '@/support-ticket/utils/getPublicSupportTicketSubmission';

const StyledSectorField = styled(StyledSupportTicketField)`
  position: relative;

  svg {
    bottom: 10px;
    color: ${themeCssVariables.accent.accent11};
    inset-inline-start: ${themeCssVariables.spacing[3]};
    pointer-events: none;
    position: absolute;
  }
`;

const StyledCustomFields = styled.fieldset`
  border: 0;
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  margin: 0;
  min-width: 0;
  padding: 0;

  &[data-compact='true'] {
    align-items: end;
    display: flex;
    flex-wrap: wrap;

    > * {
      flex: 1 1 100%;
      min-width: 0;
    }

    > label:not(:has(textarea)) {
      flex-basis: max(45%, 240px);
    }
  }
`;

const StyledFormActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[3]};
  justify-content: flex-end;
`;

type OpenSupportTicketFormProps = {
  destinations: SupportTicketDestination[];
  headingId: string;
  onCancel?: () => void;
  publicWorkspaceId?: string;
  onDestinationsChanged?: () => Promise<unknown>;
  onCreated: (ticketId: string) => void;
};

export const OpenSupportTicketForm = ({
  destinations,
  headingId,
  onCancel,
  onCreated,
  publicWorkspaceId,
  onDestinationsChanged,
}: OpenSupportTicketFormProps) => {
  const { t } = useLingui();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [startNewPublicSubmission, setStartNewPublicSubmission] =
    useState(false);
  const [sectorId, setSectorId] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [answers, setAnswers] = useState<
    Record<string, SupportTicketFormAnswer>
  >({});
  const [filesById, setFilesById] = useState<Record<string, File>>({});
  const [message, setMessage] = useState('');
  const [isOpening, setIsOpening] = useState(false);
  const [openTicket] = useMutation(OPEN_SUPPORT_TICKET, {
    context: { skipRetry: true },
  });
  const [openPublicTicket] = useMutation(OPEN_PUBLIC_SUPPORT_TICKET);
  const internalForm = useQuery(
    SUPPORT_TICKET_FORM,
    sectorId && !publicWorkspaceId
      ? { variables: { sectorId, forEditing: false }, fetchPolicy: 'no-cache' }
      : skipToken,
  );
  const publicForm = useQuery(
    PUBLIC_SUPPORT_TICKET_FORM,
    sectorId && publicWorkspaceId
      ? {
          variables: { sectorId, workspaceId: publicWorkspaceId },
          fetchPolicy: 'no-cache',
        }
      : skipToken,
  );
  const { loading, error } = publicWorkspaceId ? publicForm : internalForm;
  const loadedForm = publicWorkspaceId
    ? publicForm.data?.publicSupportTicketForm
    : internalForm.data?.supportTicketForm;
  const form = loadedForm?.sectorId === sectorId ? loadedForm : undefined;
  const refetch = async (): Promise<SupportTicketForm | undefined> =>
    publicWorkspaceId
      ? (await publicForm.refetch()).data?.publicSupportTicketForm
      : (await internalForm.refetch()).data?.supportTicketForm;

  const resetSector = () => {
    setSectorId('');
    setAnswers({});
    setFilesById({});
  };

  const changeAnswer = (
    id: string,
    value: SupportTicketFormAnswer | undefined,
  ) => {
    setAnswers((previous) => {
      const next = { ...previous };
      if (value === undefined) {
        delete next[id];
      } else {
        next[id] = value;
      }
      return next;
    });
  };

  const submit = async () => {
    if (!form || !subject.trim() || !description.trim() || isOpening) {
      return;
    }

    const validation = validateSupportTicketFormSubmission(form, {
      version: form.version,
      answers,
    });
    if (!validation.ok) {
      const firstIssue =
        validation.code === 'INVALID_ANSWERS'
          ? validation.issues[0]
          : undefined;
      const field = form.fields.find(({ id }) => id === firstIssue?.fieldId);
      setMessage(
        field
          ? t`Revise o campo “${field.label}”.`
          : t`Revise as respostas do formulário.`,
      );
      return;
    }

    const uploads = validation.snapshot.answers.flatMap((answer) =>
      answer.type === 'ATTACHMENTS' && Array.isArray(answer.value)
        ? answer.value.flatMap((id) => {
            const file = filesById[id];
            return file !== undefined ? [{ id, file }] : [];
          })
        : [],
    );

    if (
      uploads.length > SUPPORT_TICKET_ATTACHMENT_MAX_COUNT ||
      uploads.some(({ file }) => file.size === 0) ||
      uploads.reduce((total, { file }) => total + file.size, 0) >
        SUPPORT_TICKET_ATTACHMENT_MAX_BYTES
    ) {
      setMessage(t`Escolha até 10 arquivos não vazios, com 10 MB no total.`);
      return;
    }

    setIsOpening(true);
    setMessage('');
    try {
      const variables = {
        sectorId,
        subject,
        description,
        formVersion: form.version,
        answers,
        uploads,
      };
      if (publicWorkspaceId) {
        const submission = await getPublicSupportTicketSubmission({
          workspaceId: publicWorkspaceId,
          name,
          email,
          subject,
          description,
          snapshot: validation.snapshot,
          uploads,
          startNew: startNewPublicSubmission,
        });
        setStartNewPublicSubmission(false);
        const result = await openPublicTicket({
          variables: {
            ...variables,
            workspaceId: publicWorkspaceId,
            name: name.trim(),
            email,
            submissionId: submission.id,
          },
        });
        const ticket = result.data?.openPublicSupportTicket;

        if (ticket) {
          sessionStorage.removeItem(submission.key);
          onCreated(ticket.id);
        }

        return;
      }

      const result = await openTicket({ variables });
      const ticket = result.data?.openSupportTicket.ticket;

      if (ticket) {
        onCreated(ticket.id);
      }
    } catch (openingError) {
      const reasons = CombinedGraphQLErrors.is(openingError)
        ? openingError.errors.map(({ extensions }) => extensions?.reason)
        : [];

      if (reasons.includes('SECTOR_UNAVAILABLE')) {
        resetSector();
        setMessage(
          t`Este setor deixou de receber chamados externos. Escolha outro setor.`,
        );
        void onDestinationsChanged?.().catch(() => undefined);
        return;
      }

      if (
        reasons.includes('SUPPORT_TICKET_FORM_CHANGED') ||
        reasons.includes('FORM_CHANGED')
      ) {
        try {
          const current = await refetch();
          if (current) {
            setAnswers(rebaseSupportTicketFormDraft(form, current, answers));
            setMessage(
              t`O formulário mudou. Revise os campos atualizados antes de enviar novamente.`,
            );
            return;
          }
        } catch {
          setMessage(
            t`Não foi possível carregar o formulário atualizado. Tente novamente.`,
          );
          return;
        }
      }
      setMessage(
        t`Não foi possível abrir o chamado. Revise os dados e tente novamente.`,
      );
    } finally {
      setIsOpening(false);
    }
  };

  const requiredMark = !publicWorkspaceId && (
    <StyledTicketRequiredMark aria-hidden="true"> *</StyledTicketRequiredMark>
  );

  return (
    <StyledSupportTicketForm
      aria-labelledby={headingId}
      aria-busy={isOpening}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {publicWorkspaceId && (
        <StyledSupportTicketField>
          {t`Full name`}
          <input
            type="text"
            name="name"
            autoComplete="name"
            maxLength={160}
            required
            pattern=".*\S.*"
            value={name}
            disabled={isOpening}
            onChange={(event) => setName(event.target.value)}
          />
        </StyledSupportTicketField>
      )}
      {publicWorkspaceId && (
        <StyledSupportTicketField>
          {t`E-mail`}
          <input
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            disabled={isOpening}
            onChange={(event) => setEmail(event.target.value)}
          />
        </StyledSupportTicketField>
      )}
      <StyledSectorField>
        <span>
          {t`Setor de destino`}
          {requiredMark}
        </span>
        {!publicWorkspaceId && <IconHierarchy size={20} aria-hidden="true" />}
        <select
          required
          value={sectorId}
          disabled={isOpening}
          onChange={(event) => {
            setSectorId(event.target.value);
            setAnswers({});
            setFilesById({});
            setMessage('');
          }}
        >
          <option value="">{t`Selecione um setor`}</option>
          {destinations.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </StyledSectorField>
      <StyledSupportTicketField>
        <span>
          {t`Assunto`}
          {requiredMark}
        </span>
        <input
          required
          maxLength={160}
          placeholder={
            publicWorkspaceId ? undefined : t`Resuma sua solicitação`
          }
          value={subject}
          disabled={isOpening}
          onChange={(event) => setSubject(event.target.value)}
        />
      </StyledSupportTicketField>
      <StyledSupportTicketField>
        <span>
          {t`Descrição`}
          {requiredMark}
        </span>
        <textarea
          required
          rows={4}
          maxLength={20000}
          placeholder={
            publicWorkspaceId ? undefined : t`Conte o que aconteceu.`
          }
          value={description}
          disabled={isOpening}
          onChange={(event) => setDescription(event.target.value)}
        />
      </StyledSupportTicketField>
      {loading && <p role="status">{t`Carregando formulário…`}</p>}
      {error && (
        <StyledSupportTicketError role="alert">
          {t`Não foi possível carregar o formulário.`}{' '}
          <button
            type="button"
            onClick={() => {
              void refetch().catch(() => undefined);
            }}
          >{t`Tentar novamente`}</button>
        </StyledSupportTicketError>
      )}
      {form && form.fields.length > 0 && (
        <StyledCustomFields
          disabled={isOpening}
          data-compact={!publicWorkspaceId}
        >
          {form.fields.map((field) => {
            const value = answers[field.id];
            return (
              <SupportTicketCustomField
                key={field.id}
                compact={!publicWorkspaceId}
                field={field}
                value={value}
                uploadNames={
                  Array.isArray(value)
                    ? value.flatMap((id) => filesById[id]?.name ?? [])
                    : []
                }
                onChange={(next) => changeAnswer(field.id, next)}
                onFilesChange={(selectedFiles) => {
                  const entries = selectedFiles.map(
                    (file) => [crypto.randomUUID(), file] as const,
                  );
                  setFilesById((current) => {
                    const next = { ...current };
                    if (Array.isArray(value)) {
                      for (const id of value) {
                        delete next[id];
                      }
                    }
                    return {
                      ...next,
                      ...Object.fromEntries(entries),
                    };
                  });
                  changeAnswer(
                    field.id,
                    entries.map(([id]) => id),
                  );
                }}
              />
            );
          })}
        </StyledCustomFields>
      )}
      {message && (
        <StyledSupportTicketError role="alert">
          {message}
        </StyledSupportTicketError>
      )}
      <StyledFormActions>
        {publicWorkspaceId && message && (
          <Button
            type="button"
            variant="outline"
            disabled={isOpening}
            onClick={() => {
              setStartNewPublicSubmission(true);
              setMessage('');
            }}
          >
            {t`Abrir outro chamado`}
          </Button>
        )}
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={isOpening}
            onClick={onCancel}
          >
            {t`Cancelar`}
          </Button>
        )}
        <Button
          type="submit"
          variant="solid"
          color="accent"
          disabled={!form || loading || isOpening}
        >
          {isOpening ? t`Abrindo…` : t`Abrir chamado`}
        </Button>
      </StyledFormActions>
    </StyledSupportTicketForm>
  );
};
