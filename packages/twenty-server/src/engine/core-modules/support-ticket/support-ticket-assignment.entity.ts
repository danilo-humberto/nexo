import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';

import { CREATE_SUPPORT_TICKET_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-63/create-support-ticket-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';

@Entity({ name: 'supportTicketAssignment', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: CREATE_SUPPORT_TICKET_UPGRADE_COMMAND_NAME,
})
@Index('IDX_SUPPORT_TICKET_ASSIGNEE', ['userWorkspaceId', 'ticketId'])
export class SupportTicketAssignmentEntity {
  @Column('uuid')
  workspaceId: string;

  @PrimaryColumn('uuid', {
    primaryKeyConstraintName: 'PK_SUPPORT_TICKET_ASSIGNMENT',
  })
  ticketId: string;

  @PrimaryColumn('uuid', {
    primaryKeyConstraintName: 'PK_SUPPORT_TICKET_ASSIGNMENT',
  })
  userWorkspaceId: string;

  @ManyToOne(() => SupportTicketEntity, { onDelete: 'CASCADE' })
  @JoinColumn([
    {
      name: 'workspaceId',
      referencedColumnName: 'workspaceId',
      foreignKeyConstraintName: 'FK_SUPPORT_TICKET_ASSIGNMENT_TICKET',
    },
    { name: 'ticketId', referencedColumnName: 'id' },
  ])
  ticket: Relation<SupportTicketEntity>;

  @ManyToOne(() => UserWorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userWorkspaceId',
    foreignKeyConstraintName: 'FK_SUPPORT_TICKET_ASSIGNMENT_MEMBER',
  })
  userWorkspace: Relation<UserWorkspaceEntity>;
}
