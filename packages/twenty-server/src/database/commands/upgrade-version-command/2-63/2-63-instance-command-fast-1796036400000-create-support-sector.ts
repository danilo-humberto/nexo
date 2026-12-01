import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.63.0', 1796036400000)
export class CreateSupportSectorFastInstanceCommand
  implements FastInstanceCommand
{
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "core"."supportSector" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "workspaceId" uuid NOT NULL,
        "name" varchar(120) NOT NULL,
        "isActive" boolean NOT NULL DEFAULT true,
        "acceptsExternalRequests" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_a4852f08ac3ba9824da3b8ac74b" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_SUPPORT_SECTOR_WORKSPACE_ID_ID" UNIQUE ("workspaceId", "id"),
        CONSTRAINT "FK_a4c11d2da1c7d32b4fd2a5f0ee2"
          FOREIGN KEY ("workspaceId") REFERENCES "core"."workspace" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "core"."userWorkspace"
      ADD COLUMN "supportSectorId" uuid,
      ADD CONSTRAINT "FK_USER_WORKSPACE_SUPPORT_SECTOR"
        FOREIGN KEY ("workspaceId", "supportSectorId")
        REFERENCES "core"."supportSector" ("workspaceId", "id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "core"."userWorkspace"
      DROP CONSTRAINT "FK_USER_WORKSPACE_SUPPORT_SECTOR",
      DROP COLUMN "supportSectorId"
    `);
    await queryRunner.query('DROP TABLE "core"."supportSector"');
  }
}
