import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.63.0', 1796126400000)
export class CreateSupportTicketFastInstanceCommand implements FastInstanceCommand {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "core"."supportTicket" (
        "workspaceId" uuid NOT NULL,
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "sectorId" uuid NOT NULL,
        "requesterUserId" uuid,
        "requesterEmail" varchar(254),
        "subject" varchar(160) NOT NULL,
        "description" text NOT NULL,
        "status" varchar(24) NOT NULL DEFAULT 'OPEN',
        "revision" integer NOT NULL DEFAULT 1,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_SUPPORT_TICKET" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_SUPPORT_TICKET_WORKSPACE_ID_ID" UNIQUE ("workspaceId", "id"),
        CONSTRAINT "CHK_SUPPORT_TICKET_REQUESTER"
          CHECK (("requesterUserId" IS NULL) <> ("requesterEmail" IS NULL)),
        CONSTRAINT "CHK_SUPPORT_TICKET_STATUS"
          CHECK ("status" IN ('OPEN', 'IN_PROGRESS', 'WAITING_FOR_REQUESTER', 'RESOLVED', 'CLOSED')),
        CONSTRAINT "FK_e561e09ac3a0ae3a9f44a255e54"
          FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_SUPPORT_TICKET_SECTOR"
          FOREIGN KEY ("workspaceId", "sectorId") REFERENCES "core"."supportSector" ("workspaceId", "id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_SUPPORT_TICKET_REQUESTER"
      ON "core"."supportTicket" ("workspaceId", "requesterUserId")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_SUPPORT_TICKET_SECTOR"
      ON "core"."supportTicket" ("workspaceId", "sectorId")
    `);
    await queryRunner.query(`
      CREATE TABLE "core"."supportTicketEvent" (
        "workspaceId" uuid NOT NULL,
        "ticketId" uuid NOT NULL,
        "revision" integer NOT NULL,
        "kind" varchar(24) NOT NULL,
        "actorUserWorkspaceId" uuid,
        "previousStatus" varchar(24),
        "status" varchar(24) NOT NULL,
        "sectorId" uuid NOT NULL,
        "previousSectorId" uuid,
        "assigneeUserWorkspaceId" uuid,
        "body" text,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_SUPPORT_TICKET_EVENT" PRIMARY KEY ("ticketId", "revision"),
        CONSTRAINT "FK_SUPPORT_TICKET_EVENT_TICKET"
          FOREIGN KEY ("workspaceId", "ticketId") REFERENCES "core"."supportTicket" ("workspaceId", "id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "core"."supportTicketAssignment" (
        "workspaceId" uuid NOT NULL,
        "ticketId" uuid NOT NULL,
        "userWorkspaceId" uuid NOT NULL,
        CONSTRAINT "PK_SUPPORT_TICKET_ASSIGNMENT" PRIMARY KEY ("ticketId", "userWorkspaceId"),
        CONSTRAINT "FK_SUPPORT_TICKET_ASSIGNMENT_TICKET"
          FOREIGN KEY ("workspaceId", "ticketId") REFERENCES "core"."supportTicket" ("workspaceId", "id") ON DELETE CASCADE,
        CONSTRAINT "FK_SUPPORT_TICKET_ASSIGNMENT_MEMBER"
          FOREIGN KEY ("userWorkspaceId") REFERENCES "core"."userWorkspace" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_SUPPORT_TICKET_ASSIGNEE"
      ON "core"."supportTicketAssignment" ("userWorkspaceId", "ticketId")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "core"."supportTicketAssignment"');
    await queryRunner.query('DROP TABLE "core"."supportTicketEvent"');
    await queryRunner.query('DROP TABLE "core"."supportTicket"');
  }
}
