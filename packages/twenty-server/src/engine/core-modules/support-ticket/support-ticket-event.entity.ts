import { Field, Int, ObjectType } from '@nestjs/graphql';

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';

import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { CREATE_SUPPORT_TICKET_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/create-support-ticket-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';

@ObjectType('SupportTicketEvent')
@Entity({ name: 'supportTicketEvent', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: CREATE_SUPPORT_TICKET_UPGRADE_COMMAND_NAME,
})
@Index('IDX_SUPPORT_TICKET_EVENT_NOTIFICATION_PENDING', ['createdAt'], {
  where: '"notificationPending"',
})
export class SupportTicketEventEntity {
  @WasIntroducedInUpgrade({
    upgradeCommandName:
      '2.63.0_AddPublicSupportTicketsFastInstanceCommand_1796396400000',
  })
  @Column('boolean', { default: false })
  notificationPending: boolean;

  @Column('uuid')
  workspaceId: string;

  @PrimaryColumn('uuid', {
    primaryKeyConstraintName: 'PK_SUPPORT_TICKET_EVENT',
  })
  ticketId: string;

  @Field(() => Int)
  @PrimaryColumn('integer', {
    primaryKeyConstraintName: 'PK_SUPPORT_TICKET_EVENT',
  })
  revision: number;

  @ManyToOne(() => SupportTicketEntity, { onDelete: 'CASCADE' })
  @JoinColumn([
    {
      name: 'workspaceId',
      referencedColumnName: 'workspaceId',
      foreignKeyConstraintName: 'FK_SUPPORT_TICKET_EVENT_TICKET',
    },
    { name: 'ticketId', referencedColumnName: 'id' },
  ])
  ticket: Relation<SupportTicketEntity>;

  @Field(() => SupportTicketEventKind)
  @Column('varchar', { length: 24 })
  kind: SupportTicketEventKind;

  @Field(() => UUIDScalarType, { nullable: true })
  @Column('uuid', { nullable: true })
  actorUserWorkspaceId: string | null;

  @Field(() => String, { nullable: true })
  actorName: string | null;

  @Field(() => SupportTicketStatus, { nullable: true })
  @Column('varchar', { length: 24, nullable: true })
  previousStatus: SupportTicketStatus | null;

  @Field(() => SupportTicketStatus)
  @Column('varchar', { length: 24 })
  status: SupportTicketStatus;

  @Field(() => UUIDScalarType)
  @Column('uuid')
  sectorId: string;

  @Field(() => UUIDScalarType, { nullable: true })
  @Column('uuid', { nullable: true })
  previousSectorId: string | null;

  @Field(() => UUIDScalarType, { nullable: true })
  @Column('uuid', { nullable: true })
  assigneeUserWorkspaceId: string | null;

  @Field(() => String, { nullable: true })
  @Column('text', { nullable: true })
  body: string | null;

  @Field()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
