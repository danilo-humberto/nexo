import { z } from 'zod';

const identifier = z.uuid().lowercase();
const label = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine((value) => !value.includes(String.fromCharCode(0)));

const optionSchema = z.strictObject({ id: identifier, label });
const optionsSchema = z
  .array(optionSchema)
  .min(1)
  .max(100)
  .refine(
    (options) => new Set(options.map(({ id }) => id)).size === options.length,
    { message: 'Option identifiers must be unique.' },
  );

const field = { id: identifier, label, required: z.boolean() };
const supportTicketFormFieldSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...field, type: z.literal('SHORT_TEXT') }),
  z.strictObject({ ...field, type: z.literal('LONG_TEXT') }),
  z.strictObject({ ...field, type: z.literal('NUMBER') }),
  z.strictObject({ ...field, type: z.literal('DATE') }),
  z.strictObject({
    ...field,
    type: z.literal('SINGLE_SELECT'),
    options: optionsSchema,
  }),
  z.strictObject({
    ...field,
    type: z.literal('MULTI_SELECT'),
    options: optionsSchema,
  }),
  z.strictObject({ ...field, type: z.literal('ATTACHMENTS') }),
]);

export const supportTicketFormFieldsSchema = z
  .array(supportTicketFormFieldSchema)
  .max(50)
  .refine(
    (fields) => new Set(fields.map(({ id }) => id)).size === fields.length,
    { message: 'Field identifiers must be unique.' },
  );

export const supportTicketFormSchema = z.strictObject({
  sectorId: identifier,
  version: z.int().nonnegative(),
  fields: supportTicketFormFieldsSchema,
});

export type SupportTicketForm = z.infer<typeof supportTicketFormSchema>;
export type SupportTicketFormField = z.infer<
  typeof supportTicketFormFieldSchema
>;
