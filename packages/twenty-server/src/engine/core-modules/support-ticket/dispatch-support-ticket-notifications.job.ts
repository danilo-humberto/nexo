import { InjectDataSource } from '@nestjs/typeorm';

import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { DataSource } from 'typeorm';

import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { EmailService } from 'src/engine/core-modules/email/email.service';
import { Process } from 'src/engine/core-modules/message-queue/decorators/process.decorator';
import { Processor } from 'src/engine/core-modules/message-queue/decorators/processor.decorator';
import { MessageQueue } from 'src/engine/core-modules/message-queue/message-queue.constants';
import { renderSupportTicketNotificationEmail } from 'src/engine/core-modules/support-ticket/render-support-ticket-notification-email.util';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketTrackingTokenService } from 'src/engine/core-modules/support-ticket/support-ticket-tracking-token.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';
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
                })
              )?.email
            : undefined);

        if (recipient) {
          const workspace = await manager.findOneByOrFail(WorkspaceEntity, {
            id: workspaceId,
          });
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
          const isOpening = event.kind === SupportTicketEventKind.OPENED;
          const isReply = event.kind === SupportTicketEventKind.TEAM_REPLIED;
          const status = statusLabels[event.status];
          const trackingUrl = url.href;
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
              text: `${notice}\n\n${ticket.subject}\n\nProtocolo: ${ticketId}\nStatus: ${status}\n\nAcompanhe o chamado: ${trackingUrl}`,
              html: await renderSupportTicketNotificationEmail({
                event,
                subject: ticket.subject,
                protocol: ticketId,
                status,
                trackingUrl,
                serverUrl: this.config.get('SERVER_URL'),
              }),
              redactContentInLogs: true,
            },
            `support-ticket-${ticketId}-${revision}`,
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
}
