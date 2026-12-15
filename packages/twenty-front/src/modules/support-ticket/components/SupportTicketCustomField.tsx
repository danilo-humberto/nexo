import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useState } from 'react';
import {
  type SupportTicketFormAnswer,
  type SupportTicketFormField,
} from 'twenty-shared/support-ticket-form';
import { IconPaperclip } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import {
  StyledSupportTicketField,
  StyledSupportTicketStack,
  StyledTicketRequiredMark,
} from '@/support-ticket/components/SupportTicketLayout';

const StyledDropZone = styled.span`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border: 1px dashed ${themeCssVariables.font.color.tertiary};
  border-radius: ${themeCssVariables.border.radius.md};
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  flex-wrap: wrap;
  font-weight: ${themeCssVariables.font.weight.regular};
  gap: ${themeCssVariables.spacing[2]};
  justify-content: center;
  min-height: 64px;
  position: relative;

  strong,
  svg {
    color: ${themeCssVariables.accent.accent11};
  }

  &:hover,
  &:focus-within,
  &[data-dragging='true'] {
    background: ${themeCssVariables.accent.accent2};
    border-color: ${themeCssVariables.accent.accent11};
  }

  &:focus-within {
    outline: 2px solid ${themeCssVariables.accent.accent10};
    outline-offset: 1px;
  }

  input {
    cursor: pointer;
    height: 100%;
    inset: 0;
    opacity: 0;
    position: absolute;
  }
`;

type SupportTicketCustomFieldProps = {
  compact?: boolean;
  field: SupportTicketFormField;
  value: SupportTicketFormAnswer | undefined;
  uploadNames: string[];
  onChange: (value: SupportTicketFormAnswer | undefined) => void;
  onFilesChange: (files: File[]) => void;
};

export const SupportTicketCustomField = ({
  compact = false,
  field,
  value,
  uploadNames,
  onChange,
  onFilesChange,
}: SupportTicketCustomFieldProps) => {
  const { t } = useLingui();
  const [dragging, setDragging] = useState(false);
  const name = !field.required ? (
    field.label
  ) : !compact ? (
    t`${field.label} (obrigatório)`
  ) : (
    <span>
      {field.label}
      <StyledTicketRequiredMark> *</StyledTicketRequiredMark>
    </span>
  );
  const values = Array.isArray(value) ? value : [];
  const textValue = typeof value === 'string' ? value : '';

  if (field.type === 'MULTI_SELECT') {
    return (
      <fieldset>
        <legend>{name}</legend>
        <StyledSupportTicketStack>
          {field.options.map((option) => (
            <label key={option.id}>
              <input
                type="checkbox"
                checked={values.includes(option.id)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...values, option.id]
                      : values.filter((id) => id !== option.id),
                  )
                }
              />
              {option.label}
            </label>
          ))}
        </StyledSupportTicketStack>
      </fieldset>
    );
  }

  if (field.type === 'ATTACHMENTS') {
    const fileInput = (
      <input
        type="file"
        multiple
        required={field.required && uploadNames.length === 0}
        onDragOver={compact ? (event) => event.preventDefault() : undefined}
        onDragEnter={() => setDragging(true)}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          setDragging(false);
          if (!compact) {
            return;
          }
          event.preventDefault();
          if (
            !event.currentTarget.matches(':disabled') &&
            event.dataTransfer.files.length > 0
          ) {
            onFilesChange(Array.from(event.dataTransfer.files));
          }
        }}
        onChange={(event) => {
          onFilesChange(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
    );

    return (
      <StyledSupportTicketStack>
        <StyledSupportTicketField>
          {name}
          {compact ? (
            <StyledDropZone data-dragging={dragging}>
              <IconPaperclip size={20} aria-hidden="true" />
              <strong>{t`Escolher arquivos`}</strong>
              {t`ou arraste aqui`}
              {fileInput}
            </StyledDropZone>
          ) : (
            fileInput
          )}
        </StyledSupportTicketField>
        {uploadNames.length > 0 && (
          <div>
            <span>{uploadNames.join(', ')}</span>{' '}
            <button
              type="button"
              onClick={() => onFilesChange([])}
            >{t`Remover anexos`}</button>
          </div>
        )}
      </StyledSupportTicketStack>
    );
  }

  return (
    <StyledSupportTicketField>
      {name}
      {field.type === 'LONG_TEXT' ? (
        <textarea
          required={field.required}
          value={textValue}
          rows={4}
          maxLength={20000}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : field.type === 'SINGLE_SELECT' ? (
        <select
          required={field.required}
          value={textValue}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{t`Selecione uma opção`}</option>
          {field.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.type === 'NUMBER' ? (
        <input
          type="number"
          step="any"
          required={field.required}
          value={typeof value === 'number' ? value : ''}
          onChange={(event) =>
            onChange(
              Number.isFinite(event.target.valueAsNumber)
                ? event.target.valueAsNumber
                : undefined,
            )
          }
        />
      ) : (
        <input
          required={field.required}
          value={textValue}
          type={field.type === 'DATE' ? 'date' : 'text'}
          maxLength={field.type === 'SHORT_TEXT' ? 255 : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </StyledSupportTicketField>
  );
};
