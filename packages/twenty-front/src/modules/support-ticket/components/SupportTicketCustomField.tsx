import { useLingui } from '@lingui/react/macro';
import {
  type SupportTicketFormAnswer,
  type SupportTicketFormField,
} from 'twenty-shared/support-ticket-form';

import {
  StyledSupportTicketField,
  StyledSupportTicketStack,
} from '@/support-ticket/components/SupportTicketLayout';

type SupportTicketCustomFieldProps = {
  field: SupportTicketFormField;
  value: SupportTicketFormAnswer | undefined;
  uploadNames: string[];
  onChange: (value: SupportTicketFormAnswer | undefined) => void;
  onFilesChange: (files: File[]) => void;
};

export const SupportTicketCustomField = ({
  field,
  value,
  uploadNames,
  onChange,
  onFilesChange,
}: SupportTicketCustomFieldProps) => {
  const { t } = useLingui();
  const name = field.required ? t`${field.label} (obrigatório)` : field.label;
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
    return (
      <StyledSupportTicketStack>
        <StyledSupportTicketField>
          {name}
          <input
            type="file"
            multiple
            required={field.required && uploadNames.length === 0}
            onChange={(event) => {
              onFilesChange(Array.from(event.target.files ?? []));
              event.target.value = '';
            }}
          />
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
