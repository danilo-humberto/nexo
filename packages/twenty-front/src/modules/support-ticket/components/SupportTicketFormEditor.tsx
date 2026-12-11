import { CombinedGraphQLErrors } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useState } from 'react';
import {
  supportTicketFormFieldsSchema,
  type SupportTicketForm,
  type SupportTicketFormField,
} from 'twenty-shared/support-ticket-form';
import { IconButton } from 'twenty-ui/components/input';
import { IconChevronDown, IconPlus, IconTrash } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Heading, Text } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import { SupportTicketFormPreview } from '@/support-ticket/components/SupportTicketFormPreview';
import {
  StyledSupportTicketBar,
  StyledSupportTicketError,
  StyledSupportTicketField,
  StyledSupportTicketForm,
  StyledSupportTicketPanel,
  StyledSupportTicketStack,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  SAVE_SUPPORT_TICKET_FORM,
  SUPPORT_TICKET_FORM,
} from '@/support-ticket/graphql/supportTickets';

const StyledEditorContainer = styled.div`
  container: ticket-form-editor / inline-size;
`;

const StyledEditorLayout = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  grid-template-columns: minmax(0, 1fr);

  @container ticket-form-editor (min-width: 720px) {
    grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
  }
`;

const StyledEditorPane = styled(StyledSupportTicketPanel)`
  align-content: start;
  gap: ${themeCssVariables.spacing[4]};
`;

const StyledEditorField = styled.details`
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  min-inline-size: 0;

  &[open] > summary {
    border-block-end: 1px solid ${themeCssVariables.border.color.medium};
    border-end-start-radius: 0;
    border-end-end-radius: 0;
  }

  &[open] > summary > svg {
    transform: rotate(180deg);
  }
`;

const StyledFieldSummary = styled.summary`
  align-items: center;
  background: ${themeCssVariables.background.secondary};
  border-radius: ${themeCssVariables.border.radius.md};
  cursor: pointer;
  display: grid;
  gap: ${themeCssVariables.spacing[3]};
  grid-template-columns: minmax(0, 1fr) auto;
  list-style: none;
  overflow-wrap: anywhere;
  padding: ${themeCssVariables.spacing[3]};

  &::-webkit-details-marker {
    display: none;
  }

  > span {
    display: grid;
  }
`;

const StyledFieldBody = styled(StyledSupportTicketStack)`
  padding: ${themeCssVariables.spacing[3]};
`;

const StyledRequiredLabel = styled.label`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledOptionRow = styled.div`
  align-items: end;
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  grid-template-columns: minmax(0, 1fr) auto;
`;

type SupportTicketFieldType = SupportTicketFormField['type'];

const emptyOption = () => ({ id: crypto.randomUUID(), label: '' });

const isChoice = (type: SupportTicketFieldType) =>
  type === 'SINGLE_SELECT' || type === 'MULTI_SELECT';

const changeType = (
  field: SupportTicketFormField,
  type: SupportTicketFieldType,
): SupportTicketFormField => {
  const { id, label, required } = field;
  return isChoice(type)
    ? {
        id,
        label,
        required,
        type,
        options: 'options' in field ? field.options : [emptyOption()],
      }
    : { id, label, required, type };
};

const SupportTicketFormFieldsEditor = ({
  initialForm,
  sectorName,
  onReload,
}: {
  initialForm: SupportTicketForm;
  sectorName: string;
  onReload: () => void;
}) => {
  const { t } = useLingui();
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [canReload, setCanReload] = useState(false);
  const [saveForm, { loading }] = useMutation(SAVE_SUPPORT_TICKET_FORM, {
    context: { skipRetry: true },
  });
  const labels: Record<SupportTicketFieldType, string> = {
    SHORT_TEXT: t`Texto curto`,
    LONG_TEXT: t`Texto longo`,
    NUMBER: t`Número`,
    DATE: t`Data`,
    SINGLE_SELECT: t`Seleção única`,
    MULTI_SELECT: t`Seleção múltipla`,
    ATTACHMENTS: t`Anexos`,
  };
  const fieldTypes = Object.keys(labels) as SupportTicketFieldType[];

  const changeField = (next: SupportTicketFormField) => {
    setForm((current) => ({
      ...current,
      fields: current.fields.map((field) =>
        field.id === next.id ? next : field,
      ),
    }));
    if (!canReload) {
      setMessage('');
    }
  };

  const save = async () => {
    const validated = supportTicketFormFieldsSchema.safeParse(form.fields);
    setIsError(true);
    if (!validated.success) {
      setMessage(t`Preencha o nome de cada campo e das opções de seleção.`);
      return;
    }
    try {
      const result = await saveForm({
        variables: {
          sectorId: form.sectorId,
          version: form.version,
          fields: validated.data,
        },
      });
      if (result.data) {
        setForm(result.data.saveSupportTicketForm);
        setIsError(false);
        setMessage(t`Formulário salvo.`);
      }
    } catch (error) {
      if (
        CombinedGraphQLErrors.is(error) &&
        error.errors.some(
          ({ extensions }) =>
            extensions?.reason === 'SUPPORT_TICKET_FORM_CHANGED',
        )
      ) {
        setCanReload(true);
        setMessage(
          t`Outra pessoa salvou este formulário. Carregue a versão atual para editar novamente.`,
        );
      } else {
        setMessage(t`Não foi possível salvar o formulário. Tente novamente.`);
      }
    }
  };

  return (
    <StyledEditorContainer>
      <StyledEditorLayout>
        <StyledEditorPane aria-label={t`Edição`}>
          <Heading size="lg">{t`Edição`}</Heading>
          <StyledSupportTicketForm
            aria-busy={loading}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            {form.fields.length === 0 && (
              <p>{t`Este setor ainda não tem campos personalizados.`}</p>
            )}
            {form.fields.map((field, index) => (
              <StyledEditorField
                key={field.id}
                open
                onInvalidCapture={(event) => {
                  // Let the browser focus invalid inputs inside a collapsed field.
                  event.currentTarget.open = true;
                }}
              >
                <StyledFieldSummary>
                  <span>
                    <Text render={<span />} weight="semibold">
                      {field.label.trim() || t`Campo ${index + 1}`}
                    </Text>
                    <Text render={<span />} color="secondary" size="sm">
                      {labels[field.type]}
                      {field.required && <> · {t`Obrigatório`}</>}
                    </Text>
                  </span>
                  <IconChevronDown size={16} aria-hidden="true" />
                </StyledFieldSummary>
                <StyledFieldBody>
                  <StyledSupportTicketField>
                    {t`Nome do campo`}
                    <input
                      value={field.label}
                      maxLength={160}
                      required
                      disabled={loading}
                      onChange={(event) =>
                        changeField({ ...field, label: event.target.value })
                      }
                    />
                  </StyledSupportTicketField>
                  <StyledSupportTicketField>
                    {t`Tipo de campo`}
                    <select
                      value={field.type}
                      disabled={loading}
                      onChange={(event) => {
                        const nextType = fieldTypes.find(
                          (type) => type === event.target.value,
                        );
                        if (nextType) {
                          changeField(changeType(field, nextType));
                        }
                      }}
                    >
                      {fieldTypes.map((type) => (
                        <option key={type} value={type}>
                          {labels[type]}
                        </option>
                      ))}
                    </select>
                  </StyledSupportTicketField>
                  <StyledRequiredLabel>
                    <input
                      type="checkbox"
                      checked={field.required}
                      disabled={loading}
                      onChange={(event) =>
                        changeField({
                          ...field,
                          required: event.target.checked,
                        })
                      }
                    />
                    {t`Respostas obrigatórias`}
                  </StyledRequiredLabel>
                  {'options' in field && (
                    <StyledSupportTicketStack>
                      {field.options.map((option, optionIndex) => (
                        <StyledOptionRow key={option.id}>
                          <StyledSupportTicketField>
                            {t`Opção ${optionIndex + 1}`}
                            <input
                              value={option.label}
                              maxLength={160}
                              required
                              disabled={loading}
                              onChange={(event) =>
                                changeField({
                                  ...field,
                                  options: field.options.map((currentOption) =>
                                    currentOption.id === option.id
                                      ? { ...option, label: event.target.value }
                                      : currentOption,
                                  ),
                                })
                              }
                            />
                          </StyledSupportTicketField>
                          <IconButton
                            aria-label={t`Remover opção ${optionIndex + 1}`}
                            type="button"
                            variant="ghost"
                            disabled={loading || field.options.length <= 1}
                            onClick={() =>
                              changeField({
                                ...field,
                                options: field.options.filter(
                                  ({ id }) => id !== option.id,
                                ),
                              })
                            }
                          >
                            <IconTrash />
                          </IconButton>
                        </StyledOptionRow>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        startIcon={<IconPlus />}
                        disabled={loading || field.options.length >= 100}
                        onClick={() =>
                          changeField({
                            ...field,
                            options: [...field.options, emptyOption()],
                          })
                        }
                      >{t`Adicionar opção`}</Button>
                    </StyledSupportTicketStack>
                  )}
                  <div>
                    <Button
                      type="button"
                      variant="ghost"
                      color="danger"
                      disabled={loading}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          fields: current.fields.filter(
                            ({ id }) => id !== field.id,
                          ),
                        }))
                      }
                    >{t`Remover campo`}</Button>
                  </div>
                </StyledFieldBody>
              </StyledEditorField>
            ))}
            {message &&
              (isError ? (
                <StyledSupportTicketError role="alert">
                  {message}
                </StyledSupportTicketError>
              ) : (
                <p role="status">{message}</p>
              ))}
            <StyledSupportTicketBar>
              <Button
                type="button"
                variant="outline"
                disabled={loading || form.fields.length >= 50}
                onClick={() => {
                  setForm((current) => ({
                    ...current,
                    fields: [
                      ...current.fields,
                      {
                        id: crypto.randomUUID(),
                        type: 'SHORT_TEXT',
                        label: '',
                        required: false,
                      },
                    ],
                  }));
                }}
              >{t`Adicionar campo`}</Button>
              {canReload ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onReload}
                >{t`Descartar rascunho e carregar versão atual`}</Button>
              ) : (
                <Button
                  type="submit"
                  variant="solid"
                  color="accent"
                  disabled={loading}
                >
                  {loading ? t`Salvando…` : t`Salvar formulário`}
                </Button>
              )}
            </StyledSupportTicketBar>
          </StyledSupportTicketForm>
        </StyledEditorPane>
        <SupportTicketFormPreview
          sectorName={sectorName}
          fields={form.fields}
        />
      </StyledEditorLayout>
    </StyledEditorContainer>
  );
};

export const SupportTicketFormEditor = ({
  sectorId,
  sectorName,
}: {
  sectorId: string;
  sectorName: string;
}) => {
  const { t } = useLingui();
  const { data, loading, error, refetch } = useQuery(SUPPORT_TICKET_FORM, {
    variables: { sectorId, forEditing: true },
    fetchPolicy: 'no-cache',
  });
  const form = data?.supportTicketForm;
  if (loading) {
    return <p role="status">{t`Carregando formulário…`}</p>;
  }
  if (error || !form) {
    return (
      <StyledSupportTicketError role="alert">{t`Não foi possível acessar o formulário deste setor.`}</StyledSupportTicketError>
    );
  }
  return (
    <SupportTicketFormFieldsEditor
      key={form.version}
      initialForm={form}
      sectorName={sectorName}
      onReload={() => {
        void refetch().catch(() => undefined);
      }}
    />
  );
};
