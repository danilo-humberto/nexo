import { type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type FastInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/fast-instance-command.interface';

@RegisteredInstanceCommand('2.63.0', 1796396500000)
export class AddSupportSectorCrmAccessFastInstanceCommand
  implements FastInstanceCommand
{
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core."supportSector"
        ADD COLUMN "crmObjectMetadataIds" uuid[] NOT NULL DEFAULT '{}',
        ADD COLUMN "crmTools" text[] NOT NULL DEFAULT '{}';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE core."supportSector"
        DROP COLUMN "crmObjectMetadataIds",
        DROP COLUMN "crmTools";
    `);
  }
}
