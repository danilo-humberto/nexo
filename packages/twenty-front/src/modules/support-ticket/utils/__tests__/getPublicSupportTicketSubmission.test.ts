import { File as NodeFile } from 'node:buffer';
import { webcrypto } from 'node:crypto';

import { getPublicSupportTicketSubmission } from '@/support-ticket/utils/getPublicSupportTicketSubmission';

const initialCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
const initialStorage = Object.getOwnPropertyDescriptor(
  globalThis,
  'sessionStorage',
);
const attempts = new Map<string, string>();

const draft = (attachmentId: string) => ({
  workspaceId: 'workspace',
  name: 'Maria Silva',
  email: 'requester@example.test',
  subject: 'Pedido de teste',
  description: 'Detalhes do pedido',
  snapshot: {
    sectorId: 'sector',
    version: 1,
    answers: [
      {
        fieldId: 'attachment',
        label: 'Anexo',
        type: 'ATTACHMENTS' as const,
        value: [attachmentId],
      },
    ],
  },
  uploads: [
    {
      id: attachmentId,
      file: new NodeFile(['example'], 'test.txt') as unknown as File,
    },
  ],
  startNew: false,
});

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: webcrypto,
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => attempts.get(key) ?? null,
      setItem: (key: string, value: string) => attempts.set(key, value),
    },
  });
});

beforeEach(() => attempts.clear());

afterAll(() => {
  for (const [key, descriptor] of [
    ['crypto', initialCrypto],
    ['sessionStorage', initialStorage],
  ] as const) {
    if (descriptor) {
      Object.defineProperty(globalThis, key, descriptor);
    } else {
      Reflect.deleteProperty(globalThis, key);
    }
  }
});

it('recovers the same submission after recreating the draft and its attachment IDs', async () => {
  const beforeReload = await getPublicSupportTicketSubmission(
    draft('first-upload'),
  );
  const afterReload = await getPublicSupportTicketSubmission(
    draft('second-upload'),
  );

  expect(afterReload).toEqual(beforeReload);
});

it('assigns a fresh ID to different data without losing the original attempt', async () => {
  const original = draft('upload');
  const first = await getPublicSupportTicketSubmission(original);
  const different = await getPublicSupportTicketSubmission({
    ...original,
    email: 'different@example.test',
  });

  expect(different.id).not.toBe(first.id);
  const renamed = await getPublicSupportTicketSubmission({
    ...original,
    name: 'Another requester',
  });
  expect(renamed.id).not.toBe(first.id);
  expect(await getPublicSupportTicketSubmission(original)).toEqual(first);
});

it('creates a fresh attempt with the same data when explicitly requested', async () => {
  const original = draft('upload');
  const first = await getPublicSupportTicketSubmission(original);
  const newAttempt = await getPublicSupportTicketSubmission({
    ...original,
    startNew: true,
  });

  expect(newAttempt.key).toBe(first.key);
  expect(newAttempt.id).not.toBe(first.id);
  expect(await getPublicSupportTicketSubmission(original)).toEqual(newAttempt);
});
