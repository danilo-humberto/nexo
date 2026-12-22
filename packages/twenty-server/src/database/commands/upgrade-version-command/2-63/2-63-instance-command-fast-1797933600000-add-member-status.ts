import { type QueryRunner } from 'typeorm';
import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.63.0', 1797933600000)
export class AddMemberStatusFastInstanceCommand implements FastInstanceCommand {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core."userWorkspace"
        ADD COLUMN IF NOT EXISTS "isDisabled" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "accessRevokedAt" timestamptz;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core."userWorkspace" DROP COLUMN "isDisabled", DROP COLUMN "accessRevokedAt";
    `);
  }
}
