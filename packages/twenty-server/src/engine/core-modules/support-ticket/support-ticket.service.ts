import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

import {
  type SupportTicketForm,
  supportTicketFormFieldsSchema,
  validateSupportTicketFormSubmission,
} from 'twenty-shared/support-ticket-form';
import {
  DataSource,
  type EntityManager,
  type SelectQueryBuilder,
  And,
  Between,
  In,
  IsNull,
  LessThan,
  MoreThanOrEqual,
  Or,
  Raw,
} from 'typeorm';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { lockSupportCenterWorkspace } from 'src/engine/core-modules/support-ticket/lock-support-center-workspace.util';
import { recordSupportTicketEvent } from 'src/engine/core-modules/support-ticket/record-support-ticket-event.util';
import {
  SupportTicketAttachmentService,
  type SupportTicketUpload,
} from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';
import { supportTicketFormChangeError } from 'src/engine/core-modules/support-ticket/support-ticket-form-change.error';
import { SupportTicketAssignmentEntity } from 'src/engine/core-modules/support-ticket/support-ticket-assignment.entity';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketSort,
  SupportTicketStatus,
  type SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import {
  assertSupportTicketIsMutable,
  getNextSupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket-workflow';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import {
  loadTicketActorNames,
  memberDisplayName,
  memberProfileJoin,
} from 'src/engine/core-modules/support-ticket/support-ticket-member-names.util';

export type SupportTicketSession = {
  workspaceId: string;
  userWorkspaceId: string;
};
type SupportTicketActor = { member: UserWorkspaceEntity; isAdmin: boolean };
type TicketPage = {
  offset: number;
  limit: number;
  sort?: SupportTicketSort;
};

type TicketListOptions = TicketPage & {
  groupDate?: string;
  search?: string;
  assigneeIds?: string[];
  openedFrom?: Date;
  openedBefore?: Date;
  dueFrom?: string;
  dueThrough?: string;
  includeNoDueDate?: boolean;
  includeUnassigned?: boolean;
  sectorId?: string;
  sectorIds?: string[];
  status?: SupportTicketStatus;
  statuses?: SupportTicketStatus[];
};

const TICKET_SORT_COLUMNS = {
  [SupportTicketSort.UPDATED_DESC]: ['updatedAt', 'DESC'],
  [SupportTicketSort.UPDATED_ASC]: ['updatedAt', 'ASC'],
  [SupportTicketSort.SUBJECT_ASC]: ['subject', 'ASC'],
  [SupportTicketSort.SUBJECT_DESC]: ['subject', 'DESC'],
} as const;

const requiredText = (value: string, limit: number) => {
  const text = value.trim();

  if (!text || text.length > limit || text.includes(String.fromCharCode(0))) {
    throw new BadRequestException(
      `Enter text between 1 and ${limit} characters.`,
    );
  }

  return text;
};

@Injectable()
export class SupportTicketService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly supportSectorService: SupportSectorService,
    private readonly supportTicketAttachmentService: SupportTicketAttachmentService,
  ) {}

  access(session: SupportTicketSession) {
    return this.withActor(
      session,
      false,
      async (_manager, { member, isAdmin }) => ({
        isAdmin,
        sectorId: member.supportSectorId,
        userId: member.userId,
      }),
    );
  }

  getForm(
    session: SupportTicketSession,
    sectorId: string,
    forEditing: boolean,
  ) {
    return this.withActor(session, false, async (manager, actor) => {
      if (forEditing) {
        this.assertCanAttend(
          actor.isAdmin ||
            actor.member.supportSectorId === sectorId.toLowerCase(),
        );
      }

      const sector = await this.loadActiveFormSector(
        manager,
        session.workspaceId,
        sectorId,
      );

      return this.toForm(sector);
    });
  }

  saveForm(
    session: SupportTicketSession,
    sectorId: string,
    version: number,
    fields: unknown,
  ) {
    return this.withActor(session, true, async (manager, actor) => {
      this.assertCanAttend(
        actor.isAdmin ||
          actor.member.supportSectorId === sectorId.toLowerCase(),
      );
      const sector = await this.loadActiveFormSector(
        manager,
        session.workspaceId,
        sectorId,
      );

      if (version !== sector.formVersion) {
        throw supportTicketFormChangeError();
      }

      const validated = supportTicketFormFieldsSchema.safeParse(fields);

      if (!validated.success) {
        throw new BadRequestException(
          'The support ticket form fields are invalid.',
        );
      }

      sector.formVersion += 1;
      sector.formFields = validated.data;
      await manager.update(
        SupportSectorEntity,
        { id: sector.id, workspaceId: session.workspaceId },
        { formVersion: sector.formVersion, formFields: sector.formFields },
      );

      return this.toForm(sector);
    });
  }

  getAttachment(
    session: SupportTicketSession,
    ticketId: string,
    fileId: string,
  ) {
    return this.withActor(session, false, async (manager, actor) => {
      const { ticket } = await this.loadTicket(manager, actor, ticketId);
      const attachment = ticket.formSnapshot?.answers
        .flatMap((answer) => answer.attachments ?? [])
        .find(({ id }) => id === fileId.toLowerCase());

      if (!attachment) {
        throw new NotFoundException('Support ticket attachment not found.');
      }

      return attachment;
    });
  }

  listDestinations(session: SupportTicketSession) {
    return this.withActor(session, false, (manager) =>
      manager.find(SupportSectorEntity, {
        where: { workspaceId: session.workspaceId, isActive: true },
        order: { name: 'ASC', id: 'ASC' },
      }),
    );
  }

  private selectedSectorIds({ sectorIds, sectorId }: TicketListOptions) {
    const ids = sectorIds?.length ? sectorIds : sectorId ? [sectorId] : [];

    return [...new Set(ids.map((id) => id.toLowerCase()))];
  }

  private isValidDueDate(value: string) {
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      value >= '0001-01-01' &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value
    );
  }

  private dueDateFilter({
    dueFrom,
    dueThrough,
    includeNoDueDate,
  }: TicketListOptions) {
    if (dueFrom == null && dueThrough == null) {
      return includeNoDueDate ? IsNull() : undefined;
    }

    if (
      !dueFrom ||
      !dueThrough ||
      !this.isValidDueDate(dueFrom) ||
      !this.isValidDueDate(dueThrough) ||
      dueFrom > dueThrough
    ) {
      throw new BadRequestException('Invalid ticket due date range.');
    }

    const range = Between(dueFrom, dueThrough);

    return includeNoDueDate ? Or(range, IsNull()) : range;
  }

  private openingFilter({ openedFrom, openedBefore }: TicketListOptions) {
    if (!openedFrom && !openedBefore) {
      return undefined;
    }

    if (!openedFrom || !openedBefore || !(openedFrom < openedBefore)) {
      throw new BadRequestException('Invalid ticket opening range.');
    }

    return And(MoreThanOrEqual(openedFrom), LessThan(openedBefore));
  }

  private statusFilter({ statuses, status }: TicketListOptions) {
    // Older clients still send the single status argument.
    return statuses?.length ? In(statuses) : status;
  }

  private assigneeFilter(
    workspaceId: string,
    { assigneeIds, includeUnassigned }: TicketListOptions,
  ) {
    if (!assigneeIds?.length && !includeUnassigned) {
      return undefined;
    }

    return Raw(
      (ticketId) => {
        const conditions: string[] = [];

        if (assigneeIds?.length) {
          conditions.push(`${ticketId} IN (
            SELECT a."ticketId" FROM core."supportTicketAssignment" a
            WHERE a."workspaceId" = :assignmentWorkspaceId
              AND a."userWorkspaceId" = ANY(:assigneeIds::uuid[])
          )`);
        }

        if (includeUnassigned) {
          // Match the active memberships used to display assignee names.
          conditions.push(`NOT EXISTS (
            SELECT 1 FROM core."supportTicketAssignment" a
            JOIN core."userWorkspace" m ON m.id = a."userWorkspaceId"
              AND m."workspaceId" = a."workspaceId" AND m."deletedAt" IS NULL
            WHERE ${ticketId} = a."ticketId" AND a."workspaceId" = :assignmentWorkspaceId
          )`);
        }

        return `(${conditions.join(' OR ')})`;
      },
      { assignmentWorkspaceId: workspaceId, assigneeIds },
    );
  }

  listFilterAssignees(session: SupportTicketSession, mine: boolean) {
    return this.withActor(
      session,
      false,
      async (manager, { member, isAdmin }) => {
        if (!mine && !isAdmin && !member.supportSectorId) {
          throw new ForbiddenException('You cannot access this support queue.');
        }

        const scope = mine
          ? `EXISTS (
            SELECT 1 FROM core."supportTicketAssignment" a
            JOIN core."supportTicket" t ON t.id = a."ticketId" AND t."workspaceId" = a."workspaceId"
            WHERE a."workspaceId" = m."workspaceId" AND a."userWorkspaceId" = m.id
              AND t."requesterUserId" = $2
          )`
          : 'm."supportSectorId" IS NOT NULL AND ($2::uuid IS NULL OR m."supportSectorId" = $2)';

        const candidates: Array<{
          userWorkspaceId: string;
          displayName: string;
        }> = await manager.query(
          `SELECT m.id AS "userWorkspaceId",
                  COALESCE(${memberDisplayName}, '') AS "displayName"
           FROM core."userWorkspace" m JOIN core."user" u ON u.id = m."userId"
           ${memberProfileJoin(session.workspaceId)}
           WHERE m."workspaceId" = $1 AND m."deletedAt" IS NULL AND ${scope}
           ORDER BY "displayName", m.id`,
          [
            session.workspaceId,
            mine ? member.userId : isAdmin ? null : member.supportSectorId,
          ],
        );

        return candidates;
      },
    );
  }

  private loadTicketPage(
    query: SelectQueryBuilder<SupportTicketEntity>,
    options: TicketListOptions,
  ) {
    const page = this.pageOptions(options);
    const search = options.search?.trim();
    if (search) {
      query.andWhere('strpos(lower(ticket.subject), lower(:search)) > 0', {
        search,
      });
    }

    const sortField = `ticket.${page.field}`;
    if (options.groupDate) {
      if (!this.isValidDueDate(options.groupDate)) {
        throw new BadRequestException('Invalid ticket grouping date.');
      }
      // Apply the same buckets as the table before limiting the result.
      query
        .setParameter('groupDate', options.groupDate)
        .orderBy(
          `CASE
            WHEN ticket.status IN ('RESOLVED', 'CLOSED') THEN 4
            WHEN ticket."dueDate" IS NULL THEN 3
            WHEN ticket."dueDate" < :groupDate THEN 0
            WHEN ticket."dueDate" = :groupDate THEN 1
            ELSE 2 END`,
          'ASC',
        )
        .addOrderBy(sortField, page.direction);
    } else {
      query.orderBy(sortField, page.direction);
    }

    return query
      .addOrderBy('ticket.id', 'ASC')
      .skip(page.skip)
      .take(page.take)
      .getMany();
  }

  listMine(session: SupportTicketSession, options: TicketListOptions) {
    return this.withActor(session, false, async (manager, { member }) => {
      const sectorIds = this.selectedSectorIds(options);
      const status = this.statusFilter(options);
      const createdAt = this.openingFilter(options);
      const dueDate = this.dueDateFilter(options);
      const assigneeFilter = this.assigneeFilter(member.workspaceId, options);
      const query = manager
        .createQueryBuilder(SupportTicketEntity, 'ticket')
        .setFindOptions({
          where: {
            workspaceId: member.workspaceId,
            requesterUserId: member.userId,
            ...(assigneeFilter ? { id: assigneeFilter } : {}),
            ...(sectorIds.length
              ? {
                  sectorId:
                    sectorIds.length === 1 ? sectorIds[0] : In(sectorIds),
                }
              : {}),
            ...(status ? { status } : {}),
            ...(createdAt ? { createdAt } : {}),
            ...(dueDate ? { dueDate } : {}),
          },
        });
      const tickets = await this.loadTicketPage(query, options);
      return this.enrichTickets(manager, tickets);
    });
  }

  private queueSectorIds(actor: SupportTicketActor, requested: string[] = []) {
    if (actor.isAdmin) {
      return requested;
    }

    const ownSectorId = actor.member.supportSectorId;

    if (!ownSectorId || requested.some((id) => id !== ownSectorId)) {
      throw new ForbiddenException('You cannot access this support queue.');
    }

    return [ownSectorId];
  }

  listFilterRequesters(session: SupportTicketSession) {
    return this.withActor(session, false, async (manager, actor) => {
      const [sectorId] = this.queueSectorIds(actor);
      const requesters: Array<{ userId: string; displayName: string }> =
        await manager.query(
          `SELECT DISTINCT t."requesterUserId" AS "userId",
                  COALESCE(${memberDisplayName}, '') AS "displayName"
           FROM core."supportTicket" t
           LEFT JOIN core."user" u ON u.id = t."requesterUserId"
           ${memberProfileJoin(session.workspaceId)}
           WHERE t."workspaceId" = $1 AND t."requesterUserId" IS NOT NULL
             AND ($2::uuid IS NULL OR t."sectorId" = $2)
           ORDER BY "displayName", "userId"`,
          [session.workspaceId, sectorId ?? null],
        );

      return requesters;
    });
  }

  listQueue(
    session: SupportTicketSession,
    options: TicketListOptions & {
      assignedToMe: boolean;
      requesterIds?: string[];
      includeExternal?: boolean;
    },
  ) {
    return this.withActor(session, false, async (manager, actor) => {
      const sectorIds = this.queueSectorIds(
        actor,
        this.selectedSectorIds(options),
      );
      const query = manager
        .createQueryBuilder(SupportTicketEntity, 'ticket')
        .where('ticket."workspaceId" = :workspaceId', {
          workspaceId: session.workspaceId,
        });
      const status = this.statusFilter(options);
      const createdAt = this.openingFilter(options);
      const dueDate = this.dueDateFilter(options);

      if (dueDate) {
        query.andWhere({ dueDate });
      }

      if (createdAt) {
        query.andWhere({ createdAt });
      }

      if (status) {
        query.andWhere({ status });
      } else {
        query.andWhere('ticket.status != :status', {
          status: SupportTicketStatus.CLOSED,
        });
      }

      if (sectorIds.length === 1) {
        query.andWhere('ticket."sectorId" = :sectorId', {
          sectorId: sectorIds[0],
        });
      } else if (sectorIds.length > 1) {
        query.andWhere({ sectorId: In(sectorIds) });
      }

      if (options.requesterIds?.length) {
        const selected = In(options.requesterIds);
        query.andWhere({
          requesterUserId: options.includeExternal
            ? Or(selected, IsNull())
            : selected,
        });
      } else if (options.includeExternal) {
        query.andWhere({ requesterUserId: IsNull() });
      }

      const assigneeFilter = this.assigneeFilter(session.workspaceId, options);

      if (assigneeFilter) {
        query.andWhere({ id: assigneeFilter });
      }

      if (options.assignedToMe) {
        const assignments = query
          .subQuery()
          .select('1')
          .from(SupportTicketAssignmentEntity, 'assignment')
          .where('assignment."workspaceId" = ticket."workspaceId"')
          .andWhere('assignment."ticketId" = ticket.id')
          .andWhere('assignment."userWorkspaceId" = :userWorkspaceId')
          .getQuery();

        query.andWhere(`EXISTS ${assignments}`, {
          userWorkspaceId: actor.member.id,
        });
      }

      const tickets = await this.loadTicketPage(query, options);
      return this.enrichTickets(manager, tickets);
    });
  }

  detail(session: SupportTicketSession, ticketId: string) {
    return this.withActor(session, false, async (manager, actor) => {
      const { ticket } = await this.loadTicket(manager, actor, ticketId);

      return this.loadDetail(manager, ticket);
    });
  }

  listAssigneeCandidates(session: SupportTicketSession, ticketId: string) {
    return this.withActor(session, false, async (manager, actor) => {
      const { ticket, canAttend } = await this.loadTicket(
        manager,
        actor,
        ticketId,
      );

      this.assertCanAttend(canAttend);
      assertSupportTicketIsMutable(ticket.status);

      return manager.query<
        { userWorkspaceId: string; userId: string; displayName: string }[]
      >(
        `SELECT m.id AS "userWorkspaceId", m."userId",
                COALESCE(${memberDisplayName}, '') AS "displayName"
         FROM core."userWorkspace" m
         JOIN core."user" u ON u.id = m."userId"
         ${memberProfileJoin(ticket.workspaceId)}
         WHERE m."workspaceId" = $1 AND m."supportSectorId" = $2
           AND NOT m."isDisabled" AND NOT u.disabled AND u."deletedAt" IS NULL
           AND m."deletedAt" IS NULL
         ORDER BY "displayName", m.id`,
        [ticket.workspaceId, ticket.sectorId],
      );
    });
  }

  async open(
    session: SupportTicketSession,
    input: {
      sectorId: string;
      subject: string;
      description: string;
      formVersion?: number | null;
      answers?: unknown;
      uploads?: SupportTicketUpload[] | null;
    },
  ) {
    await this.supportSectorService.assertEnabled(session.workspaceId);
    const subject = requiredText(input.subject, 160);
    const description = requiredText(input.description, 20000);
    const uploads = await this.supportTicketAttachmentService.readUploads(
      input.uploads ?? [],
    );

    const validateForm = async (manager: EntityManager) => {
      const sector = await this.loadActiveFormSector(
        manager,
        session.workspaceId,
        input.sectorId,
      );
      const result = validateSupportTicketFormSubmission(this.toForm(sector), {
        version: input.formVersion ?? 0,
        answers: input.answers ?? {},
      });

      if (!result.ok) {
        if (result.code === 'FORM_CHANGED') {
          throw supportTicketFormChangeError();
        }

        throw new BadRequestException(
          'The support ticket form answers are invalid.',
        );
      }

      return { sector, snapshot: result.snapshot };
    };

    // Storage may acquire its own database connections for quota enforcement.
    const preflight = uploads.length
      ? await this.withActor(session, false, validateForm)
      : undefined;
    const staged = preflight
      ? await this.supportTicketAttachmentService.stage(
          this.dataSource.manager,
          session.workspaceId,
          preflight.snapshot,
          uploads,
        )
      : [];

    return this.withActor(session, true, async (manager, { member }) => {
      const { sector, snapshot } = await validateForm(manager);

      await this.supportTicketAttachmentService.promote(
        manager,
        member.workspaceId,
        snapshot,
        staged,
      );

      const ticket = await manager.save(SupportTicketEntity, {
        workspaceId: member.workspaceId,
        requesterUserId: member.userId,
        sectorId: sector.id,
        subject,
        description,
        formSnapshot: snapshot,
      });

      await recordSupportTicketEvent(
        manager,
        ticket,
        null,
        member.id,
        SupportTicketEventKind.OPENED,
      );

      return this.loadDetail(manager, ticket);
    });
  }

  reply(session: SupportTicketSession, ticketId: string, body: string) {
    return this.withActor(session, true, async (manager, actor) => {
      const { ticket, isRequester } = await this.loadTicket(
        manager,
        actor,
        ticketId,
      );
      const previous = { ...ticket };

      assertSupportTicketIsMutable(ticket.status);

      if (
        isRequester &&
        ticket.status === SupportTicketStatus.WAITING_FOR_REQUESTER
      ) {
        ticket.status = SupportTicketStatus.IN_PROGRESS;
      }

      await recordSupportTicketEvent(
        manager,
        ticket,
        previous,
        actor.member.id,
        isRequester
          ? SupportTicketEventKind.REQUESTER_REPLIED
          : SupportTicketEventKind.TEAM_REPLIED,
        {
          body: requiredText(body, 20000),
        },
      );

      return this.loadDetail(manager, ticket);
    });
  }

  transition(
    session: SupportTicketSession,
    ticketId: string,
    action: SupportTicketTransition,
  ) {
    return this.withActor(session, true, async (manager, actor) => {
      const { ticket, canAttend, isRequester } = await this.loadTicket(
        manager,
        actor,
        ticketId,
      );
      const previous = { ...ticket };

      ticket.status = getNextSupportTicketStatus(ticket.status, action, {
        canAttend,
        isRequester,
      });
      await recordSupportTicketEvent(
        manager,
        ticket,
        previous,
        actor.member.id,
        SupportTicketEventKind.STATUS_CHANGED,
      );

      return this.loadDetail(manager, ticket);
    });
  }

  forward(session: SupportTicketSession, ticketId: string, sectorId: string) {
    return this.withActor(session, true, async (manager, actor) => {
      const { ticket, canAttend } = await this.loadTicket(
        manager,
        actor,
        ticketId,
      );
      const previous = { ...ticket };

      this.assertCanAttend(canAttend);
      assertSupportTicketIsMutable(ticket.status);

      const destination = await this.supportSectorService.assertActiveSector(
        ticket.workspaceId,
        sectorId,
        manager,
      );

      if (ticket.sectorId === destination.id) {
        throw new BadRequestException('Choose a different destination sector.');
      }

      await manager.delete(SupportTicketAssignmentEntity, {
        workspaceId: ticket.workspaceId,
        ticketId,
      });
      ticket.sectorId = destination.id;
      ticket.status = SupportTicketStatus.OPEN;
      await recordSupportTicketEvent(
        manager,
        ticket,
        previous,
        actor.member.id,
        SupportTicketEventKind.FORWARDED,
      );

      return this.loadDetail(manager, ticket);
    });
  }

  setAssignee(
    session: SupportTicketSession,
    options: {
      ticketId: string;
      assigneeUserWorkspaceId: string;
      assigned: boolean;
      expectedRevision: number;
    },
  ) {
    return this.withActor(session, true, async (manager, actor) => {
      const { ticket, canAttend } = await this.loadTicket(
        manager,
        actor,
        options.ticketId,
      );

      this.assertCanAttend(canAttend);
      assertSupportTicketIsMutable(ticket.status);

      if (ticket.revision !== options.expectedRevision) {
        return {
          applied: false,
          detail: await this.loadDetail(manager, ticket),
        };
      }

      const assignment = {
        workspaceId: ticket.workspaceId,
        ticketId: ticket.id,
        userWorkspaceId: options.assigneeUserWorkspaceId,
      };
      const exists = await manager.existsBy(
        SupportTicketAssignmentEntity,
        assignment,
      );

      if (options.assigned && !exists) {
        const eligible = await manager.existsBy(UserWorkspaceEntity, {
          id: assignment.userWorkspaceId,
          workspaceId: ticket.workspaceId,
          supportSectorId: ticket.sectorId,
          isDisabled: false,
          user: { disabled: false, deletedAt: IsNull() },
          deletedAt: IsNull(),
        });

        if (!eligible) {
          throw new BadRequestException(
            'The assignee must belong to the sector handling this ticket.',
          );
        }

        await manager.insert(SupportTicketAssignmentEntity, assignment);
      }

      if (!options.assigned && exists) {
        await manager.delete(SupportTicketAssignmentEntity, assignment);
      }

      if (options.assigned !== exists) {
        await recordSupportTicketEvent(
          manager,
          ticket,
          { ...ticket },
          actor.member.id,
          options.assigned
            ? SupportTicketEventKind.ASSIGNED
            : SupportTicketEventKind.UNASSIGNED,
          { assigneeUserWorkspaceId: assignment.userWorkspaceId },
        );
      }

      return { applied: true, detail: await this.loadDetail(manager, ticket) };
    });
  }

  setDueDate(
    session: SupportTicketSession,
    options: {
      ticketId: string;
      dueDate: string | null;
      expectedRevision: number;
    },
  ) {
    return this.withActor(session, true, async (manager, actor) => {
      const { ticket, canAttend } = await this.loadTicket(
        manager,
        actor,
        options.ticketId,
      );
      this.assertCanAttend(canAttend);
      assertSupportTicketIsMutable(ticket.status);
      const { dueDate } = options;
      if (dueDate !== null && !this.isValidDueDate(dueDate)) {
        throw new BadRequestException('Enter a valid due date.');
      }
      if (ticket.revision !== options.expectedRevision) {
        return {
          applied: false,
          detail: await this.loadDetail(manager, ticket),
        };
      }
      if (ticket.dueDate !== dueDate) {
        await manager.update(
          SupportTicketEntity,
          { id: ticket.id, workspaceId: ticket.workspaceId },
          { dueDate },
        );
        await recordSupportTicketEvent(
          manager,
          ticket,
          { ...ticket },
          actor.member.id,
          SupportTicketEventKind.DUE_DATE_CHANGED,
          { body: dueDate },
        );
      }
      return { applied: true, detail: await this.loadDetail(manager, ticket) };
    });
  }

  private async enrichTickets(
    manager: EntityManager,
    tickets: SupportTicketEntity[],
  ) {
    if (tickets.length === 0) {
      return tickets;
    }
    const rows: Array<{
      id: string;
      requesterName: string | null;
      assigneeNames: string[];
    }> = await manager.query(
      `
      SELECT t.id, ${memberDisplayName} AS "requesterName",
        COALESCE((SELECT json_agg(COALESCE(${memberDisplayName}, '') ORDER BY ${memberDisplayName}, m.id)
          FROM core."supportTicketAssignment" a
          JOIN core."userWorkspace" m ON m.id = a."userWorkspaceId" AND m."workspaceId" = a."workspaceId" AND m."deletedAt" IS NULL
          JOIN core."user" u ON u.id = m."userId"
          ${memberProfileJoin(tickets[0].workspaceId)}
          WHERE a."ticketId" = t.id AND a."workspaceId" = t."workspaceId"), '[]') AS "assigneeNames"
      FROM core."supportTicket" t
      LEFT JOIN core."user" u ON u.id = t."requesterUserId"
      ${memberProfileJoin(tickets[0].workspaceId)}
      WHERE t."workspaceId" = $1 AND t.id = ANY($2::uuid[])
    `,
      [tickets[0].workspaceId, tickets.map(({ id }) => id)],
    );
    const metadata = new Map(rows.map((row) => [row.id, row]));
    return tickets.map((ticket) =>
      Object.assign(ticket, {
        requesterName: ticket.requesterUserId
          ? (metadata.get(ticket.id)?.requesterName ?? null)
          : (ticket.externalRequesterName ?? null),
        assigneeNames: metadata.get(ticket.id)?.assigneeNames ?? [],
      }),
    );
  }

  private async loadActiveFormSector(
    manager: EntityManager,
    workspaceId: string,
    sectorId: string,
  ) {
    const sector = await manager.findOneBy(SupportSectorEntity, {
      id: sectorId,
      workspaceId,
      isActive: true,
    });

    if (!sector) {
      throw new BadRequestException('This sector is unavailable.');
    }

    return sector;
  }

  private toForm(sector: SupportSectorEntity): SupportTicketForm {
    return {
      sectorId: sector.id,
      version: sector.formVersion,
      fields: sector.formFields,
    };
  }

  private async withActor<TResult>(
    session: SupportTicketSession,
    write: boolean,
    operation: (
      manager: EntityManager,
      actor: SupportTicketActor,
    ) => Promise<TResult>,
  ) {
    await this.supportSectorService.assertEnabled(session.workspaceId);

    return this.dataSource.transaction(
      write ? 'READ COMMITTED' : 'REPEATABLE READ',
      async (manager) => {
        if (write) {
          await lockSupportCenterWorkspace(manager, session.workspaceId);
        }

        const member = await manager.findOneBy(UserWorkspaceEntity, {
          id: session.userWorkspaceId,
          workspaceId: session.workspaceId,
          isDisabled: false,
          deletedAt: IsNull(),
        });

        if (!member) {
          throw new ForbiddenException('Workspace membership is required.');
        }

        const isAdmin = await this.supportSectorService.isWorkspaceAdmin(
          session.workspaceId,
          member.id,
          manager,
        );

        return operation(manager, { member, isAdmin });
      },
    );
  }

  private async loadTicket(
    manager: EntityManager,
    actor: SupportTicketActor,
    ticketId: string,
  ) {
    const ticket = await manager.findOneBy(SupportTicketEntity, {
      workspaceId: actor.member.workspaceId,
      id: ticketId,
    });

    if (!ticket) {
      throw new NotFoundException('Support ticket not found.');
    }

    const canAttend =
      actor.isAdmin || actor.member.supportSectorId === ticket.sectorId;
    const isRequester = ticket.requesterUserId === actor.member.userId;

    if (!canAttend && !isRequester) {
      throw new NotFoundException('Support ticket not found.');
    }

    return { ticket, canAttend, isRequester };
  }

  private async loadDetail(
    manager: EntityManager,
    ticket: SupportTicketEntity,
  ) {
    const { workspaceId, id: ticketId } = ticket;
    const current = await manager.findOneByOrFail(SupportTicketEntity, {
      workspaceId,
      id: ticketId,
    });
    const assignments = await manager
      .createQueryBuilder(SupportTicketAssignmentEntity, 'assignment')
      .innerJoin(
        'assignment.userWorkspace',
        'member',
        'member."workspaceId" = assignment."workspaceId" AND member."deletedAt" IS NULL',
      )
      .where(
        'assignment."workspaceId" = :workspaceId AND assignment."ticketId" = :ticketId',
        { workspaceId, ticketId },
      )
      .orderBy('assignment.userWorkspaceId', 'ASC')
      .getMany();
    const events = await manager.find(SupportTicketEventEntity, {
      where: { workspaceId, ticketId },
      order: { revision: 'ASC' },
    });
    const actorNames = current.requesterUserId
      ? await loadTicketActorNames(manager, workspaceId, events)
      : null;
    for (const event of events) {
      event.actorName = event.actorUserWorkspaceId
        ? (actorNames?.get(event.actorUserWorkspaceId) ?? null)
        : null;
    }

    return {
      ticket: (await this.enrichTickets(manager, [current]))[0],
      formSnapshot: current.formSnapshot,
      assigneeUserWorkspaceIds: assignments.map(
        ({ userWorkspaceId }) => userWorkspaceId,
      ),
      events,
    };
  }

  private assertCanAttend(canAttend: boolean) {
    if (!canAttend) {
      throw new ForbiddenException(
        'Only the team handling this ticket can perform this action.',
      );
    }
  }

  private pageOptions({ offset, limit, sort }: TicketPage) {
    if (offset < 0 || limit < 1 || limit > 100) {
      throw new BadRequestException(
        'Use a non-negative offset and a limit between 1 and 100.',
      );
    }

    const [field, direction] =
      TICKET_SORT_COLUMNS[sort ?? SupportTicketSort.UPDATED_DESC];

    return {
      skip: offset,
      take: limit,
      field,
      direction,
    };
  }
}
