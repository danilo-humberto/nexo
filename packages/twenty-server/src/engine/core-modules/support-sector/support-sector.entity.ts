import { Field, ObjectType } from '@nestjs/graphql';

import { type SupportTicketFormField } from 'twenty-shared/support-ticket-form';

import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { ADD_SUPPORT_SECTOR_CRM_ACCESS_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/add-support-sector-crm-access-upgrade-command-name.constant';
import { ADD_SUPPORT_TICKET_FORM_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/add-support-ticket-form-upgrade-command-name.constant';
import { CREATE_SUPPORT_SECTOR_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/create-support-sector-upgrade-command-name.constant';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

@ObjectType('SupportSector')
@Entity({ name: 'supportSector', schema: 'core' })
@Unique('UQ_SUPPORT_SECTOR_WORKSPACE_ID_ID', ['workspaceId', 'id'])
@WasIntroducedInUpgrade({
  upgradeCommandName: CREATE_SUPPORT_SECTOR_UPGRADE_COMMAND_NAME,
})
export class SupportSectorEntity extends WorkspaceRelatedEntity {
  @Field(() => UUIDScalarType)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Field()
  @Column({ default: true })
  isActive: boolean;

  @Field()
  @Column({ default: false })
  acceptsExternalRequests: boolean;

  @WasIntroducedInUpgrade({
    upgradeCommandName: ADD_SUPPORT_TICKET_FORM_UPGRADE_COMMAND_NAME,
  })
  @Column('integer', { default: 0 })
  formVersion: number;

  @WasIntroducedInUpgrade({
    upgradeCommandName: ADD_SUPPORT_TICKET_FORM_UPGRADE_COMMAND_NAME,
  })
  @Column('jsonb', { default: () => "'[]'::jsonb" })
  formFields: SupportTicketFormField[];

  @WasIntroducedInUpgrade({
    upgradeCommandName: ADD_SUPPORT_SECTOR_CRM_ACCESS_UPGRADE_COMMAND_NAME,
  })
  @Column('uuid', { array: true, default: () => "'{}'" })
  crmObjectMetadataIds: string[];

  @WasIntroducedInUpgrade({
    upgradeCommandName: ADD_SUPPORT_SECTOR_CRM_ACCESS_UPGRADE_COMMAND_NAME,
  })
  @Column('text', { array: true, default: () => "'{}'" })
  crmTools: string[];
}
