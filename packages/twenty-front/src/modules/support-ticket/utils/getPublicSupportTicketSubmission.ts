import { type SupportTicketFormSnapshot } from 'twenty-shared/support-ticket-form';

const digest = async (data: BufferSource) => {
  const hash = await crypto.subtle.digest('SHA-256', data);

  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
};

export const getPublicSupportTicketSubmission = async ({
  workspaceId,
  name,
  email,
  subject,
  description,
  snapshot,
  uploads,
  startNew,
}: {
  workspaceId: string;
  name: string;
  email: string;
  subject: string;
  description: string;
  snapshot: SupportTicketFormSnapshot;
  uploads: { id: string; file: File }[];
  startNew: boolean;
}) => {
  const files = new Map(
    await Promise.all(
      uploads.map(
        async ({ id, file }) =>
          [
            id,
            {
              name: file.name,
              content: await digest(await file.arrayBuffer()),
            },
          ] as const,
      ),
    ),
  );
  const fingerprint = await digest(
    new TextEncoder().encode(
      JSON.stringify({
        sectorId: snapshot.sectorId,
        version: snapshot.version,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        subject: subject.trim(),
        description: description.trim(),
        answers: snapshot.answers.map(({ fieldId, type, value }) => ({
          fieldId,
          value:
            type === 'ATTACHMENTS' && Array.isArray(value)
              ? value.map((id) => files.get(id))
              : value,
        })),
      }),
    ),
  );
  const key = `nexo-public-support-submission-${workspaceId}-${fingerprint}`;
  const id = (!startNew && sessionStorage.getItem(key)) || crypto.randomUUID();

  sessionStorage.setItem(key, id);

  return { key, id };
};
