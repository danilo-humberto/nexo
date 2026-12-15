import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useEffect, useRef, useState } from 'react';
import {
  type SupportTicketFormAnswer,
  type SupportTicketFormField,
} from 'twenty-shared/support-ticket-form';
import { IconEye, IconPencil, IconForms } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { SupportTicketCustomField } from '@/support-ticket/components/SupportTicketCustomField';

const StyledCanvas = styled.section`
  background-image: radial-gradient(
    ${themeCssVariables.border.color.medium} 1px,
    transparent 1px
  );
  background-size: 16px 16px;
  padding: 0 6px 24px;
  scroll-padding-block: 68px 24px;
`;
const StyledModes = styled.div`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  width: fit-content;
  margin: 0 auto 22px;
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: 10px;
  padding: 3px;
  background: ${themeCssVariables.background.secondary};
  button {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 18px;
    border: 0;
    border-radius: 7px;
    color: ${themeCssVariables.font.color.secondary};
    font: inherit;
    font-weight: 500;
    cursor: pointer;
    background: transparent;
    &[aria-pressed='true'] {
      background: #3564ea;
      color: white;
    }
  }
`;
const StyledPaper = styled.div`
  color-scheme: light;
  color: #191e2b;
  font-size: 14px;
  background: white;
  margin: auto;
  max-width: 580px;
  border-radius: 14px;
  box-shadow: 0 6px 26px #0002;
  overflow-wrap: anywhere;
  padding: 32px clamp(10px, 2cqw, 34px);
  box-sizing: border-box;
  > svg {
    display: block;
    margin: auto;
    color: #3166ed;
    background: #eaf1ff;
    border-radius: 15px;
    padding: 14px;
    box-sizing: content-box;
  }
  h2 {
    text-align: center;
    font-size: 26px;
    letter-spacing: -0.6px;
    margin: 12px 0 22px;
  }
  fieldset {
    border: 0;
    margin: 0;
    min-width: 0;
    padding: 0;
  }
  label,
  legend {
    color: #191e2b;
    font-weight: 600;
  }
  legend {
    margin-bottom: 10px;
  }
  label:has(input[type='checkbox']) {
    font-weight: 400;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  label :is(input:not([type='checkbox']), select, textarea) {
    background: white;
    border: 1px solid #ced4df;
    border-radius: 7px;
    color: #384254;
    min-height: 42px;
    padding: 10px;
    opacity: 1;
    font-weight: 400;
  }
  label > span:has(input[type='file']) {
    background: #fafbff;
    border-color: #a6b4ce;
    color: #535e73;
    min-height: 90px;
    strong,
    svg {
      color: #2758ce;
    }
  }
  input {
    accent-color: #3564ea;
  }
`;
const StyledField = styled.div`
  padding: 14px;
  border: 1px solid transparent;
  border-radius: 9px;
  position: relative;
  &[data-selected='true'] {
    background: #f1f6ff;
    border-color: #397aff;
  }
  &:has(> button):hover {
    border-color: #689aff;
  }
  > button {
    position: absolute;
    inset: 0;
    width: 100%;
    border: none;
    background: transparent;
    cursor: pointer;
    border-radius: inherit;
  }
`;

const PreviewField = ({
  field,
  selected,
  onSelect,
  preview,
}: {
  field: SupportTicketFormField;
  selected: boolean;
  onSelect: () => void;
  preview: boolean;
}) => {
  const [value, setValue] = useState<SupportTicketFormAnswer>();
  const [names, setNames] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selected || preview) return;
    const row = ref.current;
    const canvas = row?.closest('section');
    if (row && canvas && canvas.scrollHeight > canvas.clientHeight) {
      row.scrollIntoView?.({ block: 'nearest' });
    }
  }, [selected, preview]);
  return (
    <StyledField ref={ref} data-selected={!preview && selected}>
      <fieldset disabled={!preview} inert={!preview}>
        <SupportTicketCustomField
          compact
          field={field}
          value={value}
          uploadNames={names}
          onChange={setValue}
          onFilesChange={(files) => setNames(files.map((file) => file.name))}
        />
      </fieldset>
      {!preview && (
        <button
          type="button"
          aria-pressed={selected}
          aria-label={field.label}
          onClick={onSelect}
        />
      )}
    </StyledField>
  );
};

export const SupportTicketFormPreview = ({
  fields,
  sectorName,
  selectedId,
  onSelect,
  preview,
  onPreviewChange,
}: {
  fields: SupportTicketFormField[];
  sectorName: string;
  selectedId?: string;
  onSelect: (id: string) => void;
  preview: boolean;
  onPreviewChange: (value: boolean) => void;
}) => {
  const { t } = useLingui();
  return (
    <StyledCanvas aria-label={t`Prévia`}>
      <StyledModes>
        <button
          type="button"
          aria-pressed={!preview}
          onClick={() => onPreviewChange(false)}
        >
          <IconPencil size={17} />
          {t`Editar`}
        </button>
        <button
          type="button"
          aria-pressed={preview}
          onClick={() => onPreviewChange(true)}
        >
          <IconEye size={17} />
          {t`Prévia`}
        </button>
      </StyledModes>
      <StyledPaper key={String(preview)}>
        <IconForms size={30} />
        <h2>{sectorName}</h2>
        {!fields.length && (
          <p>{t`Adicione um campo para visualizar o formulário.`}</p>
        )}
        {fields.map((field, index) => {
          const label = field.label.trim() || t`Campo ${index + 1}`;
          const labeledField =
            'options' in field
              ? {
                  ...field,
                  label,
                  options: field.options.map((option, i) => ({
                    ...option,
                    label: option.label.trim() || t`Opção ${i + 1}`,
                  })),
                }
              : { ...field, label };
          return (
            <PreviewField
              key={field.id}
              field={labeledField}
              selected={selectedId === field.id}
              preview={preview}
              onSelect={() => onSelect(field.id)}
            />
          );
        })}
      </StyledPaper>
    </StyledCanvas>
  );
};
