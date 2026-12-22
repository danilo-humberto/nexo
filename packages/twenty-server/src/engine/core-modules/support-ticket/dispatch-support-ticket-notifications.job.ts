import { InjectDataSource } from '@nestjs/typeorm';

import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { DataSource, type EntityManager } from 'typeorm';

import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { EmailService } from 'src/engine/core-modules/email/email.service';
import { Process } from 'src/engine/core-modules/message-queue/decorators/process.decorator';
import { Processor } from 'src/engine/core-modules/message-queue/decorators/processor.decorator';
import { MessageQueue } from 'src/engine/core-modules/message-queue/message-queue.constants';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import {
  type TeamUpdate,
  teamNotices,
  renderSupportTicketNotificationEmail,
} from 'src/engine/core-modules/support-ticket/render-support-ticket-notification-email.util';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { loadTicketActorNames } from 'src/engine/core-modules/support-ticket/support-ticket-member-names.util';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketTrackingTokenService } from 'src/engine/core-modules/support-ticket/support-ticket-tracking-token.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';

const statusLabels: Record<SupportTicketStatus, string> = {
  OPEN: 'Aberto',
  IN_PROGRESS: 'Em atendimento',
  WAITING_FOR_REQUESTER: 'Aguardando solicitante',
  RESOLVED: 'Resolvido',
  CLOSED: 'Fechado',
};

@Processor(MessageQueue.cronQueue)
export class DispatchSupportTicketNotificationsJob {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly email: EmailService,
    private readonly domains: WorkspaceDomainsService,
    private readonly trackingTokens: SupportTicketTrackingTokenService,
    private readonly config: TwentyConfigService,
  ) {}

  @Process(DispatchSupportTicketNotificationsJob.name)
  async handle() {
    await this.dataSource.transaction(async (manager) => {
      // A worker started before the migration can still have the previous schema metadata.
      if (
        !manager
          .getRepository(SupportTicketEventEntity)
          .metadata.findColumnWithPropertyName('notificationPending')
      ) {
        return;
      }

      const pending = await manager
        .createQueryBuilder(SupportTicketEventEntity, 'event')
        .where('event."notificationPending"')
        .orderBy('event."createdAt"', 'ASC')
        .addOrderBy('event."ticketId"', 'ASC')
        .addOrderBy('event.revision', 'ASC')
        .take(50)
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getMany();

      for (const event of pending) {
        const { workspaceId, ticketId, revision } = event;
        const ticket = await manager.findOneByOrFail(SupportTicketEntity, {
          workspaceId,
          id: ticketId,
        });
        const recipient =
          ticket.requesterEmail ??
          (ticket.requesterUserId
            ? (
                await manager.findOneBy(UserEntity, {
                  id: ticket.requesterUserId,
                  disabled: false,
                  userWorkspaces: { workspaceId, isDisabled: false },
                })
              )?.email
            : undefined);

        const isOpening = event.kind === SupportTicketEventKind.OPENED;
        const isRequesterReply =
          event.kind === SupportTicketEventKind.REQUESTER_REPLIED;
        const isReopening =
          event.kind === SupportTicketEventKind.STATUS_CHANGED &&
          event.previousStatus === SupportTicketStatus.RESOLVED &&
          event.status === SupportTicketStatus.IN_PROGRESS;
        const workspace = await manager.findOneByOrFail(WorkspaceEntity, {
          id: workspaceId,
        });

        // A requester only needs confirmation of a reply when it resumes service.
        if (
          recipient &&
          (!isRequesterReply || event.previousStatus !== event.status)
        ) {
          const isExternal = ticket.requesterEmail !== null;
          const url = this.domains.buildWorkspaceURL({
            workspace,
            pathname: isExternal
              ? getAppPath(AppPath.PublicSupportTicketTracking, {
                  workspaceId,
                  ticketId,
                })
              : getAppPath(AppPath.MySupportTickets, { ticketId }),
            hash: isExternal
              ? this.trackingTokens.issue(workspaceId, ticketId)
              : undefined,
          });
          let openingDetails = '';
          if (isOpening) {
            const sector = await manager.findOneBy(SupportSectorEntity, {
              workspaceId,
              id: event.sectorId,
            });
            const openedAt = event.createdAt.toLocaleString('pt-BR', {
              timeZone: 'America/Sao_Paulo',
              dateStyle: 'short',
              timeStyle: 'short',
            });
            openingDetails = `Setor: ${sector?.name ?? 'Indisponível'}. Abertura: ${openedAt} (horário de Brasília). `;
          }
          const isReply = event.kind === SupportTicketEventKind.TEAM_REPLIED;
          let replyAuthor: string | undefined;
          if (isReply && !isExternal && event.actorUserWorkspaceId) {
            const names = await loadTicketActorNames(manager, workspaceId, [
              event,
            ]);
            replyAuthor = names.get(event.actorUserWorkspaceId);
          }
          const status = statusLabels[event.status];
          const trackingUrl = url.href;
          const trackingNotice = isExternal
            ? 'Este link é pessoal e permite consultar seu chamado. Por segurança, não o compartilhe com terceiros.'
            : undefined;
          const notice =
            event.kind === SupportTicketEventKind.FORWARDED
              ? 'Seu chamado foi encaminhado.'
              : isOpening
                ? 'Seu chamado foi aberto.'
                : isReply
                  ? 'A equipe respondeu ao seu chamado.'
                  : `O status do seu chamado mudou para ${status}.`;

          await this.email.send(
            {
              from: {
                name: 'Nexo',
                address: this.config.get('EMAIL_FROM_ADDRESS'),
              },
              to: { name: '', address: recipient },
              subject: `Nexo | ${notice}`,
              text: `${replyAuthor ? `${replyAuthor} respondeu ao seu chamado.` : notice}\n\n${ticket.subject}\n\nProtocolo: ${ticketId}\nStatus: ${status}\n\n${openingDetails}Acompanhe o chamado: ${trackingUrl}${trackingNotice ? `\n\nAviso de segurança\n${trackingNotice}` : ''}`,
              html: await renderSupportTicketNotificationEmail({
                event,
                openingDetails,
                replyAuthor,
                subject: ticket.subject,
                protocol: ticketId,
                status,
                trackingUrl,
                trackingNotice,
                serverUrl: this.config.get('SERVER_URL'),
              }),
              redactContentInLogs: true,
            },
            `support-ticket-${ticketId}-${revision}`,
          );
        }

        const isRequesterClosure =
          event.kind === SupportTicketEventKind.STATUS_CHANGED &&
          event.previousStatus === SupportTicketStatus.RESOLVED &&
          event.status === SupportTicketStatus.CLOSED &&
          (ticket.requesterUserId && event.actorUserWorkspaceId
            ? await manager.existsBy(UserWorkspaceEntity, {
                id: event.actorUserWorkspaceId,
                workspaceId,
                userId: ticket.requesterUserId,
              })
            : !!ticket.requesterEmail && event.actorUserWorkspaceId === null);

        const isForwarded = event.kind === SupportTicketEventKind.FORWARDED;
        if (isOpening || isForwarded) {
          await this.notifyTeam(
            manager,
            workspace,
            ticket,
            event,
            recipient,
            isForwarded ? 'forwarded' : 'opening',
          );
        } else if (isRequesterReply || isReopening || isRequesterClosure) {
          await this.notifyTeam(
            manager,
            workspace,
            ticket,
            event,
            recipient,
            isRequesterClosure ? 'closed' : isReopening ? 'reopened' : 'reply',
          );
        }

        await manager.update(
          SupportTicketEventEntity,
          { workspaceId, ticketId, revision },
          { notificationPending: false },
        );
      }
    });
  }

  private async notifyTeam(
    manager: EntityManager,
    workspace: WorkspaceEntity,
    ticket: SupportTicketEntity,
    event: SupportTicketEventEntity,
    requesterEmail: string | undefined,
    update: TeamUpdate,
  ) {
    const { workspaceId, ticketId, revision } = event;
    // Recheck access at dispatch time: a ticket may have moved to another sector.
    if (event.sectorId !== ticket.sectorId) return;

    // Determine assignment and recipients in the same snapshot. Excluding the
    // requester from the recipients must not turn an assigned ticket into a broadcast.
    const members = await manager.query<
      { id: string; email: string; unassigned: boolean }[]
    >(
      `WITH assignments AS (
         SELECT "userWorkspaceId" FROM core."supportTicketAssignment"
         WHERE "workspaceId" = $1 AND "ticketId" = $2
       )
       SELECT DISTINCT ON (lower(u.email)) m.id, u.email,
              NOT EXISTS (SELECT 1 FROM assignments) AS unassigned
       FROM core."userWorkspace" m
       JOIN core."user" u ON u.id = m."userId"
       JOIN core."supportSector" s
         ON s.id = m."supportSectorId" AND s."workspaceId" = m."workspaceId"
       JOIN core."supportTicket" t
         ON t."workspaceId" = m."workspaceId" AND t."sectorId" = s.id
       WHERE m."workspaceId" = $1 AND t.id = $2
         AND s.id = $3 AND s."isActive"
         AND ($7::text IN ('opening', 'forwarded')
           OR m.id IN (SELECT "userWorkspaceId" FROM assignments)
           OR ($7::text = 'reply' AND NOT EXISTS (SELECT 1 FROM assignments)))
         AND m."deletedAt" IS NULL AND u."deletedAt" IS NULL AND NOT u.disabled
         AND NOT m."isDisabled"
         AND u.id IS DISTINCT FROM $4::uuid AND m.id IS DISTINCT FROM $5::uuid
         AND lower(u.email) IS DISTINCT FROM lower($6::text) AND trim(u.email) <> ''
       ORDER BY lower(u.email), m.id`,
      [
        workspaceId,
        ticketId,
        ticket.sectorId,
        ticket.requesterUserId,
        event.actorUserWorkspaceId,
        requesterEmail,
        update,
      ],
    );
    if (!members.length) return;

    const unassignedReply = update === 'reply' && members[0].unassigned;
    const notifyWholeSector = update === 'opening' || update === 'forwarded';
    const trackingUrl = this.domains.buildWorkspaceURL({
      workspace,
      pathname: getAppPath(AppPath.SupportTicketQueue, { ticketId }),
    }).href;
    const notice = `${teamNotices[update]}.`;
    const status = statusLabels[event.status];
    const html = await renderSupportTicketNotificationEmail({
      event,
      teamUpdate: update,
      unassignedReply,
      subject: ticket.subject,
      protocol: ticketId,
      status,
      trackingUrl,
      serverUrl: this.config.get('SERVER_URL'),
    });
    for (const member of members) {
      await this.email.send(
        {
          from: {
            name: 'Nexo',
            address: this.config.get('EMAIL_FROM_ADDRESS'),
          },
          to: { name: '', address: member.email },
          subject: `Nexo | ${notice}`,
          text: `${notice}\n\n${ticket.subject}\n\nProtocolo: ${ticketId}\nStatus: ${status}\n\nAcompanhe o chamado: ${trackingUrl}`,
          html,
          redactContentInLogs: true,
        },
        `support-ticket-${ticketId}-${revision}-${notifyWholeSector ? 'sector' : 'assignee'}-${member.id}`,
      );
    }
  }
}
