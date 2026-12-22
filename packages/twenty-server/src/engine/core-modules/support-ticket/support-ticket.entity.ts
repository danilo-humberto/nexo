import { Field, Int, ObjectType } from '@nestjs/graphql';

import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

import { type SupportTicketFormSnapshot } from 'twenty-shared/support-ticket-form';

import { ADD_SUPPORT_TICKET_FORM_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/add-support-ticket-form-upgrade-command-name.constant';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { CREATE_SUPPORT_TICKET_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/create-support-ticket-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportTicketStatus } from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

@ObjectType('SupportTicket')
@Entity({ name: 'supportTicket', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: CREATE_SUPPORT_TICKET_UPGRADE_COMMAND_NAME,
})
@Unique('UQ_SUPPORT_TICKET_WORKSPACE_ID_ID', ['workspaceId', 'id'])
@Unique('UQ_SUPPORT_TICKET_EXTERNAL_SUBMISSION', [
  'workspaceId',
  'externalSubmissionId',
])
@Index('IDX_SUPPORT_TICKET_SECTOR', ['workspaceId', 'sectorId'])
@Index('IDX_SUPPORT_TICKET_REQUESTER', ['workspaceId', 'requesterUserId'])
@Check(
  'CHK_SUPPORT_TICKET_REQUESTER',
  '("requesterUserId" IS NULL) <> ("requesterEmail" IS NULL)',
)
@Check(
  'CHK_SUPPORT_TICKET_STATUS',
  `"status" IN ('OPEN', 'IN_PROGRESS', 'WAITING_FOR_REQUESTER', 'RESOLVED', 'CLOSED')`,
)
export class SupportTicketEntity extends WorkspaceRelatedEntity {
  @Field(() => String, { nullable: true })
  requesterName: string | null;

  @Field(() => [String])
  assigneeNames: string[];

  @Field(() => String, { nullable: true })
  @WasIntroducedInUpgrade({
    upgradeCommandName:
      '2.63.0_AddSupportTicketDueDateFastInstanceCommand_1796306400000',
  })
  @Column('date', { nullable: true })
  dueDate: string | null;

  @Field(() => UUIDScalarType)
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_SUPPORT_TICKET',
  })
  id: string;

  @Field(() => UUIDScalarType)
  @Column('uuid')
  sectorId: string;

  @ManyToOne(() => SupportSectorEntity, { onDelete: 'NO ACTION' })
  @JoinColumn([
    {
      name: 'workspaceId',
      referencedColumnName: 'workspaceId',
      foreignKeyConstraintName: 'FK_SUPPORT_TICKET_SECTOR',
    },
    { name: 'sectorId', referencedColumnName: 'id' },
  ])
  sector: Relation<SupportSectorEntity>;

  @Field(() => UUIDScalarType, { nullable: true })
  @Column('uuid', { nullable: true })
  requesterUserId: string | null;

  @Field(() => String, { nullable: true })
  @Column('varchar', { length: 254, nullable: true })
  requesterEmail: string | null;

  @WasIntroducedInUpgrade({
    upgradeCommandName:
      '2.63.0_AddExternalRequesterNameFastInstanceCommand_1797872400000',
  })
  @Column('varchar', { length: 160, nullable: true })
  externalRequesterName: string | null;

  @WasIntroducedInUpgrade({
    upgradeCommandName:
      '2.63.0_AddPublicSupportTicketsFastInstanceCommand_1796396400000',
  })
  @Column('uuid', { nullable: true })
  externalSubmissionId: string | null;

  @Field()
  @Column('varchar', { length: 160 })
  subject: string;

  @Field()
  @Column('text')
  description: string;

  @WasIntroducedInUpgrade({
    upgradeCommandName: ADD_SUPPORT_TICKET_FORM_UPGRADE_COMMAND_NAME,
  })
  @Column('jsonb', { nullable: true })
  formSnapshot: SupportTicketFormSnapshot | null;

  @Field(() => SupportTicketStatus)
  @Column('varchar', { length: 24, default: SupportTicketStatus.OPEN })
  status: SupportTicketStatus;

  @Field(() => Int)
  @Column('integer', { default: 1 })
  revision: number;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Field()
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
