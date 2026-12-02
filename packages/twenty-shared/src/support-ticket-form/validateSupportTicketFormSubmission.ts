import { z } from 'zod';

import {
  type SupportTicketForm,
  type SupportTicketFormField,
} from './supportTicketFormSchema';

export const SUPPORT_TICKET_ATTACHMENT_MAX_COUNT = 10;
export const SUPPORT_TICKET_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export type SupportTicketFormAnswer = string | number | string[];

export type SupportTicketFormSnapshot = {
  sectorId: string;
  version: number;
  answers: Array<{
    fieldId: string;
    label: string;
    type: SupportTicketFormField['type'];
    value: SupportTicketFormAnswer;
    selectedOptions?: Array<{ id: string; label: string }>;
    attachments?: Array<{ id: string; label: string }>;
  }>;
};

type SupportTicketFormIssue = {
  fieldId: string;
  code: 'UNKNOWN_FIELD' | 'REQUIRED' | 'INVALID_ANSWER';
};

type SupportTicketFormSubmissionResult =
  | { ok: true; snapshot: SupportTicketFormSnapshot }
  | { ok: false; code: 'INVALID_SUBMISSION' | 'FORM_CHANGED' }
  | { ok: false; code: 'INVALID_ANSWERS'; issues: SupportTicketFormIssue[] };

const submissionSchema = z.strictObject({
  version: z.int().nonnegative(),
  answers: z.record(
    z.uuid().refine((id) => id === id.toLowerCase()),
    z.unknown(),
  ),
});

const textAnswer = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLength)
    .refine((value) => !value.includes(String.fromCharCode(0)));

const answerSchemaByType = {
  SHORT_TEXT: textAnswer(255),
  LONG_TEXT: textAnswer(20000),
  NUMBER: z.number(),
  DATE: z.iso.date(),
  SINGLE_SELECT: z.uuid().lowercase(),
  MULTI_SELECT: z.array(z.uuid().lowercase()).min(1).max(100),
  ATTACHMENTS: z
    .array(z.uuid().lowercase())
    .min(1)
    .max(SUPPORT_TICKET_ATTACHMENT_MAX_COUNT),
} satisfies Record<SupportTicketFormField['type'], z.ZodType>;

const isEmptyAnswer = (
  type: SupportTicketFormField['type'],
  value: unknown,
) => {
  if (value === undefined || value === null) {
    return true;
  }

  if (type === 'MULTI_SELECT' || type === 'ATTACHMENTS') {
    return Array.isArray(value) && value.length === 0;
  }

  return type !== 'NUMBER' && typeof value === 'string' && value.trim() === '';
};

export const validateSupportTicketFormSubmission = (
  form: SupportTicketForm,
  submission: unknown,
): SupportTicketFormSubmissionResult => {
  const parsedSubmission = submissionSchema.safeParse(submission);

  if (!parsedSubmission.success) {
    return { ok: false, code: 'INVALID_SUBMISSION' };
  }

  if (parsedSubmission.data.version !== form.version) {
    return { ok: false, code: 'FORM_CHANGED' };
  }

  const { answers } = parsedSubmission.data;
  const snapshot: SupportTicketFormSnapshot = {
    sectorId: form.sectorId,
    version: form.version,
    answers: [],
  };
  const fieldIds = new Set(form.fields.map(({ id }) => id));
  const issues: SupportTicketFormIssue[] = Object.keys(answers)
    .filter((fieldId) => !fieldIds.has(fieldId))
    .map((fieldId) => ({ fieldId, code: 'UNKNOWN_FIELD' }));

  for (const field of form.fields) {
    const value: unknown = answers[field.id];

    if (isEmptyAnswer(field.type, value)) {
      if (field.required) {
        issues.push({ fieldId: field.id, code: 'REQUIRED' });
      }
      continue;
    }

    const parsedAnswer = answerSchemaByType[field.type].safeParse(value);

    if (
      !parsedAnswer.success ||
      (Array.isArray(parsedAnswer.data) &&
        new Set(parsedAnswer.data).size !== parsedAnswer.data.length)
    ) {
      issues.push({ fieldId: field.id, code: 'INVALID_ANSWER' });
      continue;
    }

    const answer: SupportTicketFormSnapshot['answers'][number] = {
      fieldId: field.id,
      label: field.label,
      type: field.type,
      value: parsedAnswer.data,
    };

    if (field.type === 'SINGLE_SELECT' || field.type === 'MULTI_SELECT') {
      const optionIds = new Set(
        Array.isArray(answer.value) ? answer.value : [answer.value],
      );
      const selectedOptions = field.options.filter(({ id }) =>
        optionIds.has(id),
      );

      if (selectedOptions.length !== optionIds.size) {
        issues.push({ fieldId: field.id, code: 'INVALID_ANSWER' });
        continue;
      }

      answer.selectedOptions = selectedOptions.map(({ id, label }) => ({
        id,
        label,
      }));
    }

    snapshot.answers.push(answer);
  }

  return issues.length > 0
    ? { ok: false, code: 'INVALID_ANSWERS', issues }
    : { ok: true, snapshot };
};
