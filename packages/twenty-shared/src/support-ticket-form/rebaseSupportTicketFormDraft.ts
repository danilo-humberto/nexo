import {
  type SupportTicketForm,
  type SupportTicketFormField,
} from './supportTicketFormSchema';
import { type SupportTicketFormAnswer } from './validateSupportTicketFormSubmission';

const isSameField = (
  previous: SupportTicketFormField,
  current: SupportTicketFormField,
) => {
  if (
    previous.type !== current.type ||
    previous.label !== current.label ||
    previous.required !== current.required
  ) {
    return false;
  }

  if ('options' in previous && 'options' in current) {
    return (
      previous.options.length === current.options.length &&
      previous.options.every((option, index) => {
        const currentOption = current.options[index];

        return (
          option.id === currentOption?.id &&
          option.label === currentOption.label
        );
      })
    );
  }

  return true;
};

export const rebaseSupportTicketFormDraft = (
  previous: SupportTicketForm,
  current: SupportTicketForm,
  answers: Record<string, SupportTicketFormAnswer>,
): Record<string, SupportTicketFormAnswer> => {
  if (previous.sectorId !== current.sectorId) {
    return {};
  }

  const previousFields = new Map(
    previous.fields.map((field) => [field.id, field]),
  );

  return Object.fromEntries(
    current.fields.flatMap((field) => {
      const previousField = previousFields.get(field.id);

      const answer = answers[field.id];

      return previousField &&
        answer !== undefined &&
        isSameField(previousField, field)
        ? [[field.id, answer]]
        : [];
    }),
  );
};
