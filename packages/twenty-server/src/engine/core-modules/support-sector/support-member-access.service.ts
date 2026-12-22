import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In, IsNull, Not } from 'typeorm';
import {
  AppTokenEntity,
  AppTokenType,
} from 'src/engine/core-modules/app-token/app-token.entity';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { lockSupportCenterWorkspace } from 'src/engine/core-modules/support-ticket/lock-support-center-workspace.util';
import { recordSupportTicketEvent } from 'src/engine/core-modules/support-ticket/record-support-ticket-event.util';
import { SupportTicketAssignmentEntity } from 'src/engine/core-modules/support-ticket/support-ticket-assignment.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import {
  memberDisplayName,
  memberProfileJoin,
} from 'src/engine/core-modules/support-ticket/support-ticket-member-names.util';
import { UserSessionService } from 'src/engine/core-modules/user-session/services/user-session.service';
import { UserSessionRevokedReason } from 'src/engine/core-modules/user-session/types/user-session-revoked-reason.type';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';

type AccessChange = {
  workspaceId: string;
  userId: string;
  actorId: string;
  active: boolean;
  expectedSectorId: string | null;
  expectedPendingCount: number;
  transferTo?: string;
};

const pendingAssignments = (workspaceId: string, userWorkspaceId: string) => ({
  workspaceId,
  userWorkspaceId,
  ticket: { workspaceId, status: Not(SupportTicketStatus.CLOSED) },
});

@Injectable()
export class SupportMemberAccessService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly sectors: SupportSectorService,
    private readonly sessions: UserSessionService,
  ) {}

  async describe(workspaceId: string, userId: string) {
    const manager = this.db.manager;
    const [member] = await manager.query<
      { id: string; name: string; active: boolean; sectorId: string | null }[]
    >(
      `
 SELECT m.id,COALESCE(${memberDisplayName},u.email) AS name, NOT m."isDisabled" AS active, m."supportSectorId" AS "sectorId"
 FROM core."userWorkspace" m JOIN core."user" u ON u.id=m."userId"
 ${memberProfileJoin(workspaceId)}
 WHERE m."workspaceId"=$1 AND m."userId"=$2 AND m."deletedAt" IS NULL AND u."deletedAt" IS NULL AND NOT u.disabled`,
      [workspaceId, userId],
    );
    if (!member) throw new NotFoundException('Workspace member not found.');
    const pendingCount = await manager.countBy(
      SupportTicketAssignmentEntity,
      pendingAssignments(workspaceId, member.id),
    );
    const candidates =
      member.active && pendingCount && member.sectorId
        ? await manager.query<{ id: string; name: string }[]>(
            `
 SELECT m.id,COALESCE(${memberDisplayName},u.email) AS name
 FROM core."userWorkspace" m JOIN core."user" u ON u.id=m."userId"
 JOIN core."supportSector" s ON s.id=m."supportSectorId" AND s."workspaceId"=m."workspaceId" AND s."isActive"
 ${memberProfileJoin(workspaceId)}
 WHERE m."workspaceId"=$1 AND m."supportSectorId"=$2 AND m.id<>$3
 AND NOT m."isDisabled" AND NOT u.disabled AND m."deletedAt" IS NULL AND u."deletedAt" IS NULL
 ORDER BY name,m.id`,
            [workspaceId, member.sectorId, member.id],
          )
        : [];
    return { ...member, pendingCount, candidates };
  }

  async change(input: AccessChange) {
    const { workspaceId, userId, actorId, active, transferTo } = input;
    return this.db.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, workspaceId);
      const member = await manager.findOne(UserWorkspaceEntity, {
        where: { workspaceId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!member) throw new NotFoundException('Workspace member not found.');
      if (
        member.id === actorId ||
        !(await manager.existsBy(UserWorkspaceEntity, {
          workspaceId,
          id: actorId,
          isDisabled: false,
        })) ||
        !(await this.sectors.isWorkspaceAdmin(workspaceId, actorId, manager))
      )
        throw new ForbiddenException();
      if (
        member.isDisabled !== active ||
        member.supportSectorId !== input.expectedSectorId
      )
        throw new ConflictException('Member access has changed.');
      const assignments = await manager.find(SupportTicketAssignmentEntity, {
        where: pendingAssignments(workspaceId, member.id),
        relations: { ticket: true },
      });
      if (assignments.length !== input.expectedPendingCount)
        throw new ConflictException('Pending assignments have changed.');

      if (transferTo) {
        if (
          active ||
          !assignments.length ||
          !member.supportSectorId ||
          transferTo === member.id ||
          assignments.some(
            ({ ticket }) => ticket.sectorId !== member.supportSectorId,
          )
        )
          throw new BadRequestException('Invalid transfer.');
        await this.sectors.assertActiveSector(
          workspaceId,
          member.supportSectorId,
          manager,
        );
        const replacement = await manager.existsBy(UserWorkspaceEntity, {
          id: transferTo,
          workspaceId,
          isDisabled: false,
          supportSectorId: member.supportSectorId,
          user: { disabled: false, deletedAt: IsNull() },
        });
        if (!replacement)
          throw new BadRequestException('Unavailable replacement.');
      }

      if (!active) {
        await this.reassign(manager, assignments, actorId, transferTo);
        await manager
          .createQueryBuilder()
          .update(AppTokenEntity)
          .set({
            revokedAt: new Date(),
            context: () =>
              `COALESCE("context",'{}'::jsonb) || '{"revokedReason":"USER_REVOKED"}'::jsonb`,
          })
          .where({
            workspaceId,
            userId,
            type: In([
              AppTokenType.RefreshToken,
              AppTokenType.SsoExchangeToken,
            ]),
            revokedAt: IsNull(),
          })
          .execute();
        await this.sessions.revokeAllSessionsForUser({
          manager,
          workspaceId,
          userId,
          reason: UserSessionRevokedReason.UserRevoked,
        });
      }

      await manager.update(
        UserWorkspaceEntity,
        { workspaceId, id: member.id },
        {
          isDisabled: !active,
          ...(!active ? { accessRevokedAt: new Date() } : {}),
        },
      );
      return true;
    });
  }

  private async reassign(
    manager: EntityManager,
    assignments: SupportTicketAssignmentEntity[],
    actorId: string,
    transferTo?: string,
  ) {
    for (const {
      ticket,
      workspaceId,
      ticketId,
      userWorkspaceId,
    } of assignments) {
      await manager.delete(SupportTicketAssignmentEntity, {
        workspaceId,
        ticketId,
        userWorkspaceId,
      });
      await recordSupportTicketEvent(
        manager,
        ticket,
        { ...ticket },
        actorId,
        SupportTicketEventKind.UNASSIGNED,
        { assigneeUserWorkspaceId: userWorkspaceId },
      );
      if (!transferTo) continue;
      const replacement = {
        workspaceId,
        ticketId,
        userWorkspaceId: transferTo,
      };
      if (await manager.existsBy(SupportTicketAssignmentEntity, replacement))
        continue;
      await manager.insert(SupportTicketAssignmentEntity, replacement);
      await recordSupportTicketEvent(
        manager,
        ticket,
        { ...ticket },
        actorId,
        SupportTicketEventKind.ASSIGNED,
        { assigneeUserWorkspaceId: transferTo },
      );
    }
  }
}
