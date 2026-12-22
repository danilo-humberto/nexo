import { type EntityManager } from 'typeorm';

import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import { SupportTicketEventKind } from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';

type SupportTicketEventData = Pick<
  SupportTicketEventEntity,
  'body' | 'assigneeUserWorkspaceId'
>;

export const recordSupportTicketEvent = async (
  manager: EntityManager,
  ticket: SupportTicketEntity,
  previous: Pick<SupportTicketEntity, 'status' | 'sectorId'> | null,
  actorUserWorkspaceId: string | null,
  kind: SupportTicketEventKind,
  data: Partial<SupportTicketEventData> = {},
) => {
  const { id: ticketId, workspaceId, status, sectorId } = ticket;

  if (previous) {
    ticket.revision += 1;
    await manager.update(
      SupportTicketEntity,
      { id: ticketId, workspaceId },
      {
        status,
        sectorId,
        revision: ticket.revision,
      },
    );
  }

  await manager.insert(SupportTicketEventEntity, {
    workspaceId,
    ticketId,
    revision: ticket.revision,
    actorUserWorkspaceId,
    kind,
    status,
    sectorId,
    notificationPending:
      kind === SupportTicketEventKind.FORWARDED ||
      kind === SupportTicketEventKind.TEAM_REPLIED ||
      kind === SupportTicketEventKind.REQUESTER_REPLIED ||
      (previous !== null && previous.status !== status) ||
      kind === SupportTicketEventKind.OPENED,
    previousStatus: previous?.status ?? null,
    previousSectorId:
      previous && previous.sectorId !== sectorId ? previous.sectorId : null,
    ...data,
  });
};
