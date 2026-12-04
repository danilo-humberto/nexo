import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.63.0', 1796396400000)
export class AddPublicSupportTicketsFastInstanceCommand implements FastInstanceCommand {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core."supportTicket" ADD COLUMN "externalSubmissionId" uuid;
      ALTER TABLE core."supportTicket" ADD CONSTRAINT "UQ_SUPPORT_TICKET_EXTERNAL_SUBMISSION"
        UNIQUE ("workspaceId", "externalSubmissionId");
      ALTER TABLE core."supportTicketEvent" ADD COLUMN "notificationPending" boolean NOT NULL DEFAULT false;
      CREATE INDEX "IDX_SUPPORT_TICKET_EVENT_NOTIFICATION_PENDING"
        ON core."supportTicketEvent" ("createdAt") WHERE "notificationPending";
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX core."IDX_SUPPORT_TICKET_EVENT_NOTIFICATION_PENDING";
      ALTER TABLE core."supportTicketEvent" DROP COLUMN "notificationPending";
      ALTER TABLE core."supportTicket" DROP CONSTRAINT "UQ_SUPPORT_TICKET_EXTERNAL_SUBMISSION";
      ALTER TABLE core."supportTicket" DROP COLUMN "externalSubmissionId";
    `);
  }
}
