import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.63.0', 1796142681000)
export class AddSupportTicketFormFastInstanceCommand implements FastInstanceCommand {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "core"."supportSector"
      ADD COLUMN "formVersion" integer NOT NULL DEFAULT 0,
      ADD COLUMN "formFields" jsonb NOT NULL DEFAULT '[]'::jsonb`);
    await queryRunner.query(`ALTER TABLE "core"."supportTicket"
      ADD COLUMN "formSnapshot" jsonb`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "core"."supportTicket"
      DROP COLUMN "formSnapshot"`);
    await queryRunner.query(`ALTER TABLE "core"."supportSector"
      DROP COLUMN "formFields", DROP COLUMN "formVersion"`);
  }
}
