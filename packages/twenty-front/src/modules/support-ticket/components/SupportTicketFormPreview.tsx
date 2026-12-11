import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { type SupportTicketFormField } from 'twenty-shared/support-ticket-form';
import { Heading, Text } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import { SupportTicketCustomField } from '@/support-ticket/components/SupportTicketCustomField';
import { StyledSupportTicketPanel } from '@/support-ticket/components/SupportTicketLayout';

const StyledPreviewPane = styled(StyledSupportTicketPanel)`
  align-content: start;
  background: ${themeCssVariables.background.secondary};
  gap: ${themeCssVariables.spacing[4]};
`;

const StyledPreviewCard = styled(StyledSupportTicketPanel)`
  background: ${themeCssVariables.background.primary};
  gap: ${themeCssVariables.spacing[4]};
  overflow-wrap: anywhere;
`;

const StyledPreviewFields = styled.fieldset`
  border: 0;
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  margin: 0;
  min-inline-size: 0;
  padding: 0;

  fieldset {
    border: 0;
    margin: 0;
    min-inline-size: 0;
    padding: 0;
  }

  input:disabled,
  select:disabled,
  textarea:disabled {
    opacity: 1;
  }
`;

const ignorePreviewChange = () => {};

export const SupportTicketFormPreview = ({
  fields,
  sectorName,
}: {
  fields: SupportTicketFormField[];
  sectorName: string;
}) => {
  const { t } = useLingui();

  return (
    <StyledPreviewPane aria-label={t`Prévia`}>
      <Heading size="lg">{t`Prévia`}</Heading>
      <StyledPreviewCard as="div">
        <Heading level={3} size="lg">
          {sectorName}
        </Heading>
        {fields.length === 0 ? (
          <Text color="secondary">
            {t`Adicione um campo para visualizar o formulário.`}
          </Text>
        ) : (
          <StyledPreviewFields aria-label={sectorName} disabled>
            {fields.map((field, index) => {
              const labeledField = {
                ...field,
                label: field.label.trim() || t`Campo ${index + 1}`,
              };
              const previewField =
                'options' in labeledField
                  ? {
                      ...labeledField,
                      options: labeledField.options.map(
                        (option, optionIndex) => ({
                          ...option,
                          label:
                            option.label.trim() || t`Opção ${optionIndex + 1}`,
                        }),
                      ),
                    }
                  : labeledField;

              return (
                <SupportTicketCustomField
                  key={field.id}
                  field={previewField}
                  value={undefined}
                  uploadNames={[]}
                  onChange={ignorePreviewChange}
                  onFilesChange={ignorePreviewChange}
                />
              );
            })}
          </StyledPreviewFields>
        )}
      </StyledPreviewCard>
    </StyledPreviewPane>
  );
};
