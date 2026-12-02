import { rebaseSupportTicketFormDraft } from './rebaseSupportTicketFormDraft';
import { supportTicketFormSchema } from './supportTicketFormSchema';
import { validateSupportTicketFormSubmission } from './validateSupportTicketFormSubmission';

const id = (sequence: number) =>
  `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;

const sectorId = id(1);
const textId = id(2);
const numberId = id(3);
const dateId = id(4);
const choiceId = id(5);
const attachmentsId = id(6);
const optionId = id(7);
const multiChoiceId = id(8);
const longTextId = id(9);

const option = { id: optionId, label: 'Notebook' };
const fields = [
  { id: textId, label: 'Asset name', type: 'SHORT_TEXT', required: false },
  { id: numberId, label: 'Asset number', type: 'NUMBER', required: true },
  { id: dateId, label: 'Purchase date', type: 'DATE', required: false },
  {
    id: choiceId,
    label: 'Asset type',
    type: 'SINGLE_SELECT',
    required: false,
    options: [option],
  },
  {
    id: multiChoiceId,
    label: 'Affected assets',
    type: 'MULTI_SELECT',
    required: false,
    options: [option, { id: id(10), label: 'Monitor' }],
  },
  {
    id: attachmentsId,
    label: 'Receipt',
    type: 'ATTACHMENTS',
    required: true,
  },
  {
    id: longTextId,
    label: 'Context',
    type: 'LONG_TEXT',
    required: false,
  },
];

const buildForm = () =>
  supportTicketFormSchema.parse({ sectorId, version: 2, fields });

describe('support ticket forms', () => {
  it('rejects duplicate field and option identifiers', () => {
    const form = buildForm();

    expect(
      supportTicketFormSchema.safeParse({
        ...form,
        fields: [...fields, fields[0]],
      }).success,
    ).toBe(false);
    expect(
      supportTicketFormSchema.safeParse({
        ...form,
        fields: [{ ...fields[3], options: [option, option] }],
      }).success,
    ).toBe(false);
  });

  it('accepts zero and saves the original labels and answers', () => {
    const form = buildForm();
    const result = validateSupportTicketFormSubmission(form, {
      version: 2,
      answers: {
        [textId]: '  My notebook  ',
        [numberId]: 0,
        [dateId]: '2024-02-29',
        [choiceId]: optionId,
        [multiChoiceId]: [optionId, id(10)],
        [attachmentsId]: [id(30)],
        [longTextId]: 'It stops working in the afternoon.',
      },
    });

    const choiceField = form.fields.find(({ id }) => id === choiceId);

    if (choiceField?.type === 'SINGLE_SELECT') {
      choiceField.label = 'Equipment';
      choiceField.options.splice(0, 1);
    }

    expect(result).toMatchObject({
      ok: true,
      snapshot: {
        sectorId,
        version: 2,
        answers: [
          { fieldId: textId, value: 'My notebook' },
          { fieldId: numberId, value: 0 },
          { fieldId: dateId, value: '2024-02-29' },
          {
            fieldId: choiceId,
            label: 'Asset type',
            value: optionId,
            selectedOptions: [option],
          },
          {
            fieldId: multiChoiceId,
            value: [optionId, id(10)],
            selectedOptions: [option, { id: id(10), label: 'Monitor' }],
          },
          { fieldId: attachmentsId, value: [id(30)] },
          { fieldId: longTextId, value: 'It stops working in the afternoon.' },
        ],
      },
    });
  });

  it('reports missing attachments, invalid answers and fields outside the form', () => {
    expect(
      validateSupportTicketFormSubmission(buildForm(), {
        version: 2,
        answers: {
          [textId]: '   ',
          [numberId]: '0',
          [dateId]: '2025-02-29',
          [choiceId]: [optionId],
          [multiChoiceId]: [id(30)],
          [attachmentsId]: [],
          [id(40)]: 'Another sector',
        },
      }),
    ).toEqual({
      ok: false,
      code: 'INVALID_ANSWERS',
      issues: [
        { fieldId: id(40), code: 'UNKNOWN_FIELD' },
        { fieldId: numberId, code: 'INVALID_ANSWER' },
        { fieldId: dateId, code: 'INVALID_ANSWER' },
        { fieldId: choiceId, code: 'INVALID_ANSWER' },
        { fieldId: multiChoiceId, code: 'INVALID_ANSWER' },
        { fieldId: attachmentsId, code: 'REQUIRED' },
      ],
    });
  });

  it('rejects a stale version before validating its answers', () => {
    expect(
      validateSupportTicketFormSubmission(buildForm(), {
        version: 1,
        answers: { [id(40)]: 'A deleted field' },
      }),
    ).toEqual({ ok: false, code: 'FORM_CHANGED' });
  });

  it('supports an unconfigured sector with no custom fields', () => {
    const form = supportTicketFormSchema.parse({
      sectorId,
      version: 0,
      fields: [],
    });

    expect(
      validateSupportTicketFormSubmission(form, { version: 0, answers: {} }),
    ).toEqual({ ok: true, snapshot: { sectorId, version: 0, answers: [] } });
  });

  it('retains unchanged draft answers only for the same sector', () => {
    const previous = buildForm();
    const current = supportTicketFormSchema.parse({
      sectorId,
      version: 3,
      fields: [
        { ...fields[1], label: 'Inventory number' },
        fields[0],
        { ...fields[3], options: [{ ...option, label: 'Laptop' }] },
      ],
    });
    const answers = {
      [textId]: 'My notebook',
      [numberId]: 0,
      [choiceId]: optionId,
      [attachmentsId]: [id(30)],
    };

    expect(rebaseSupportTicketFormDraft(previous, current, answers)).toEqual({
      [textId]: 'My notebook',
    });
    expect(
      rebaseSupportTicketFormDraft(
        previous,
        { ...current, sectorId: id(50) },
        answers,
      ),
    ).toEqual({});
  });
});
