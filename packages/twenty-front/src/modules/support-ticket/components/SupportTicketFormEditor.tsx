import { CombinedGraphQLErrors } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import {
  StyledEditorLayout,
  StyledEditorPane,
  StyledFieldButton,
  StyledFormsHeader,
  StyledRequiredLabel,
} from '@/support-ticket/components/SupportTicketFormEditorStyles';
import { SupportTicketFormSortableList } from '@/support-ticket/components/SupportTicketFormSortableList';
import { type ReactNode, useState } from 'react';
import {
  supportTicketFormFieldsSchema,
  type SupportTicketForm,
  type SupportTicketFormField,
} from 'twenty-shared/support-ticket-form';
import { IconButton } from 'twenty-ui/components/input';
import {
  IconTextSize,
  IconAlignLeft,
  IconHash,
  IconCalendar,
  IconList,
  IconListCheck,
  IconPaperclip,
  IconDeviceFloppy,
  IconPlus,
  IconTrash,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Heading } from 'twenty-ui/primitives/typography';

import { SupportTicketFormPreview } from '@/support-ticket/components/SupportTicketFormPreview';
import {
  StyledTicketRequiredMark,
  StyledSupportTicketError,
  StyledSupportTicketField,
  StyledSupportTicketStack,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  SAVE_SUPPORT_TICKET_FORM,
  SUPPORT_TICKET_FORM,
} from '@/support-ticket/graphql/supportTickets';

const fieldIcons = {
  SHORT_TEXT: IconTextSize,
  LONG_TEXT: IconAlignLeft,
  NUMBER: IconHash,
  DATE: IconCalendar,
  SINGLE_SELECT: IconList,
  MULTI_SELECT: IconListCheck,
  ATTACHMENTS: IconPaperclip,
};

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
  controls,
  sectorName,
  onReload,
}: {
  initialForm: SupportTicketForm;
  controls: ReactNode;
  sectorName: string;
  onReload: () => void;
}) => {
  const { t } = useLingui();
  const [form, setForm] = useState(initialForm);
  const [selectedId, selectField] = useState<string | undefined>(
    initialForm.fields[0]?.id,
  );
  const field =
    form.fields.find(({ id }) => id === selectedId) ?? form.fields[0];
  const [preview, setPreview] = useState(false);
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

  const replaceFields = (fields: SupportTicketFormField[]) => {
    setForm((current) => ({ ...current, fields }));
    if (!canReload) setMessage('');
  };

  const changeField = (next: SupportTicketFormField) => {
    replaceFields(
      form.fields.map((item) => (item.id === next.id ? next : item)),
    );
  };

  const save = async () => {
    const validated = supportTicketFormFieldsSchema.safeParse(form.fields);
    setIsError(true);
    if (!validated.success) {
      const index = validated.error.issues[0]?.path[0];
      if (typeof index === 'number') selectField(form.fields[index]?.id);
      setPreview(false);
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
    <>
      <StyledFormsHeader>
        {controls}
        {canReload ? (
          <Button
            variant="outline"
            onClick={onReload}
          >{t`Descartar rascunho e carregar versão atual`}</Button>
        ) : (
          <Button
            variant="solid"
            color="accent"
            startIcon={<IconDeviceFloppy />}
            disabled={loading}
            onClick={() => void save()}
          >
            {loading ? t`Salvando…` : t`Salvar formulário`}
          </Button>
        )}
      </StyledFormsHeader>
      {message &&
        (isError ? (
          <StyledSupportTicketError role="alert">
            {message}
          </StyledSupportTicketError>
        ) : (
          <p role="status">{message}</p>
        ))}
      <StyledEditorLayout data-preview={preview} aria-busy={loading}>
        {!preview && (
          <StyledEditorPane aria-label={t`Campos do formulário`}>
            <Heading size="lg">{t`Campos do formulário`}</Heading>
            <SupportTicketFormSortableList
              items={form.fields}
              selectedId={field?.id}
              disabled={loading}
              onReorder={replaceFields}
            >
              {(item, index) => {
                const Icon = fieldIcons[item.type];
                return (
                  <StyledFieldButton
                    type="button"
                    aria-pressed={field?.id === item.id}
                    onClick={() => selectField(item.id)}
                  >
                    <Icon size={19} />
                    <span>
                      <strong>
                        {item.label.trim() || t`Campo ${index + 1}`}
                      </strong>
                      {item.required && (
                        <StyledTicketRequiredMark> *</StyledTicketRequiredMark>
                      )}
                      <small>{labels[item.type]}</small>
                    </span>
                  </StyledFieldButton>
                );
              }}
            </SupportTicketFormSortableList>
            <Button
              type="button"
              variant="outline"
              startIcon={<IconPlus />}
              disabled={loading || form.fields.length >= 50}
              onClick={() => {
                const id = crypto.randomUUID();
                replaceFields([
                  ...form.fields,
                  { id, type: 'SHORT_TEXT', label: '', required: false },
                ]);
                selectField(id);
              }}
            >{t`Adicionar campo`}</Button>
          </StyledEditorPane>
        )}
        <SupportTicketFormPreview
          fields={form.fields}
          sectorName={sectorName}
          selectedId={field?.id}
          onSelect={selectField}
          preview={preview}
          onPreviewChange={setPreview}
        />
        {!preview && (
          <StyledEditorPane key={field?.id} aria-label={t`Configurar campo`}>
            <Heading size="lg">{t`Configurar campo`}</Heading>
            {field ? (
              <>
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
                  {t`Obrigatório`}
                </StyledRequiredLabel>
                {'options' in field && (
                  <StyledSupportTicketStack>
                    <strong>{t`Opções`}</strong>
                    <SupportTicketFormSortableList
                      items={field.options}
                      disabled={loading}
                      onReorder={(options) =>
                        changeField({ ...field, options })
                      }
                    >
                      {(option, optionIndex) => (
                        <>
                          <StyledSupportTicketField>
                            <input
                              aria-label={t`Opção ${optionIndex + 1}`}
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
                        </>
                      )}
                    </SupportTicketFormSortableList>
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
                    startIcon={<IconTrash />}
                    disabled={loading}
                    onClick={() => {
                      const remaining = form.fields.filter(
                        (item) => item.id !== field.id,
                      );
                      selectField(
                        remaining[form.fields.indexOf(field)]?.id ??
                          remaining.at(-1)?.id,
                      );
                      replaceFields(remaining);
                    }}
                  >{t`Remover campo`}</Button>
                </div>
              </>
            ) : (
              <p>{t`Este setor ainda não tem campos personalizados.`}</p>
            )}
          </StyledEditorPane>
        )}
      </StyledEditorLayout>
    </>
  );
};

export const SupportTicketFormEditor = ({
  sectorId,
  controls,
  sectorName,
}: {
  sectorId: string;
  controls: ReactNode;
  sectorName: string;
}) => {
  const { t } = useLingui();
  const { data, loading, error, refetch } = useQuery(SUPPORT_TICKET_FORM, {
    variables: { sectorId, forEditing: true },
    fetchPolicy: 'no-cache',
  });
  const form = data?.supportTicketForm;
  if (loading || error || !form) {
    return (
      <>
        <StyledFormsHeader>{controls}</StyledFormsHeader>
        {loading ? (
          <p role="status">{t`Carregando formulário…`}</p>
        ) : (
          <StyledSupportTicketError role="alert">{t`Não foi possível acessar o formulário deste setor.`}</StyledSupportTicketError>
        )}
      </>
    );
  }
  return (
    <SupportTicketFormFieldsEditor
      key={form.version}
      initialForm={form}
      controls={controls}
      sectorName={sectorName}
      onReload={() => {
        void refetch().catch(() => undefined);
      }}
    />
  );
};
