import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import {
  type DataSource,
  type EntityManager,
  And,
  Between,
  In,
  IsNull,
  LessThan,
  MoreThanOrEqual,
  Or,
} from 'typeorm';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { type SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { type SupportTicketAttachmentService } from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketSort,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketService } from 'src/engine/core-modules/support-ticket/support-ticket.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';

const WORKSPACE_ID = '10000000-0000-4000-8000-000000000001';
const SECTOR_ID = '10000000-0000-4000-8000-000000000002';
const OTHER_SECTOR_ID = '10000000-0000-4000-8000-000000000010';
const FIELD_ID = '10000000-0000-4000-8000-000000000003';
const FILE_ID = '10000000-0000-4000-8000-000000000004';
const MEMBER_ID = '10000000-0000-4000-8000-000000000005';
const USER_ID = '10000000-0000-4000-8000-000000000006';
const TICKET_ID = '10000000-0000-4000-8000-000000000007';
const ATTACHMENT_FIELD_ID = '10000000-0000-4000-8000-000000000008';

const session = { workspaceId: WORKSPACE_ID, userWorkspaceId: MEMBER_ID };

jest.mock(
  'src/engine/core-modules/support-ticket/support-ticket-attachment.service',
  () => ({
    SupportTicketAttachmentService: class {},
  }),
);

const setup = ({
  memberSectorId,
  isAdmin = false,
}: {
  memberSectorId: string | null;
  isAdmin?: boolean;
}) => {
  const sector = {
    id: SECTOR_ID,
    formVersion: 2,
    formFields: [
      { id: FIELD_ID, label: 'Patrimônio', required: true, type: 'NUMBER' },
    ],
  };
  const member = {
    id: MEMBER_ID,
    workspaceId: WORKSPACE_ID,
    userId: USER_ID,
    supportSectorId: memberSectorId,
  };
  const ticket = {
    id: TICKET_ID,
    workspaceId: WORKSPACE_ID,
    sectorId: SECTOR_ID,
    requesterUserId: USER_ID,
    dueDate: null as string | null,
    revision: 1,
    status: SupportTicketStatus.OPEN,
    formSnapshot: {
      sectorId: SECTOR_ID,
      version: 1,
      answers: [{ attachments: [{ id: FILE_ID, label: 'recibo.pdf' }] }],
    },
  };
  const queryBuilder = {
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setFindOptions: jest.fn().mockReturnThis(),
    setParameter: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([]),
  };
  const manager = {
    query: jest.fn().mockResolvedValue([]),
    findOneBy: jest.fn((entity) => {
      if (entity === UserWorkspaceEntity) {
        return Promise.resolve(member);
      }
      if (entity === SupportSectorEntity) {
        return Promise.resolve(sector);
      }
      if (entity === SupportTicketEntity) {
        return Promise.resolve(ticket);
      }
      return Promise.resolve(null);
    }),
    update: jest.fn().mockImplementation((entity, _where, values) => {
      if (entity === SupportTicketEntity) {
        Object.assign(ticket, values);
      }
      return Promise.resolve({ affected: 1 });
    }),
    save: jest.fn().mockImplementation((_entity: unknown, values: object) =>
      Promise.resolve({
        ...values,
        id: TICKET_ID,
        revision: 1,
        status: 'OPEN',
      }),
    ),
    insert: jest.fn(),
    findOneByOrFail: jest
      .fn()
      .mockImplementation(() => Promise.resolve(ticket)),
    find: jest.fn().mockResolvedValue([]),
    createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
  };
  const runner = manager as unknown as EntityManager;
  let transactionDepth = 0;
  const dataSource = {
    manager: runner,
    transaction: jest.fn(
      async (
        _isolation,
        operation: (transaction: EntityManager) => unknown,
      ) => {
        transactionDepth += 1;
        try {
          return await operation(runner);
        } finally {
          transactionDepth -= 1;
        }
      },
    ),
  };
  const sectorService = {
    assertEnabled: jest.fn(),
    isWorkspaceAdmin: jest.fn().mockResolvedValue(isAdmin),
  };
  const attachmentService = {
    readUploads: jest.fn().mockResolvedValue([]),
    stage: jest.fn(),
    promote: jest.fn(),
  };
  const service = new SupportTicketService(
    dataSource as unknown as DataSource,
    sectorService as unknown as SupportSectorService,
    attachmentService as unknown as SupportTicketAttachmentService,
  );

  return {
    service,
    sector,
    ticket,
    manager,
    queryBuilder,
    attachmentService,
    getTransactionDepth: () => transactionDepth,
  };
};

describe('support ticket listing', () => {
  it('resolves historical actors once per workspace, independently of assignments', async () => {
    const { manager, service } = setup({ memberSectorId: null });
    manager.find.mockResolvedValueOnce([
      { actorUserWorkspaceId: MEMBER_ID },
      { actorUserWorkspaceId: 'former-assignee' },
      { actorUserWorkspaceId: MEMBER_ID },
      { actorUserWorkspaceId: null },
    ]);
    manager.query.mockResolvedValueOnce([
      { id: 'former-assignee', name: 'Carlos Oliveira' },
      { id: MEMBER_ID, name: 'Ana Silva' },
    ]);
    const detail = await service.detail(session, TICKET_ID);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('m."workspaceId" = $1'),
      [WORKSPACE_ID, [MEMBER_ID, 'former-assignee']],
    );
    expect(detail.events.map((event) => event.actorName)).toEqual([
      'Ana Silva',
      'Carlos Oliveira',
      'Ana Silva',
      null,
    ]);
  });

  it('preserves the default order and requester scope in My Tickets', async () => {
    const { queryBuilder, service } = setup({ memberSectorId: null });

    await service.listMine(session, { offset: 0, limit: 30 });

    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith({
      where: { workspaceId: WORKSPACE_ID, requesterUserId: USER_ID },
    });
    expect(queryBuilder.orderBy).toHaveBeenCalledWith(
      'ticket.updatedAt',
      'DESC',
    );
    expect(queryBuilder.addOrderBy).toHaveBeenCalledWith('ticket.id', 'ASC');
    expect(queryBuilder.skip).toHaveBeenCalledWith(0);
    expect(queryBuilder.take).toHaveBeenCalledWith(30);
  });

  it('keeps grouped searches scoped to the current requester and workspace', async () => {
    const { service, queryBuilder } = setup({ memberSectorId: null });
    await service.listMine(session, {
      offset: 0,
      limit: 31,
      search: 'contrato',
      groupDate: '2026-12-16',
    });
    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith({
      where: { workspaceId: WORKSPACE_ID, requesterUserId: USER_ID },
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('strpos'),
      { search: 'contrato' },
    );
    expect(queryBuilder.setParameter).toHaveBeenCalledWith(
      'groupDate',
      '2026-12-16',
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith(
      expect.stringContaining('CASE'),
      'ASC',
    );
  });

  it('applies My Tickets filters and sort to the database page', async () => {
    const { queryBuilder, service } = setup({ memberSectorId: null });

    await service.listMine(session, {
      offset: 30,
      limit: 31,
      sectorId: SECTOR_ID,
      status: SupportTicketStatus.CLOSED,
      sort: SupportTicketSort.SUBJECT_ASC,
    });

    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith({
      where: {
        workspaceId: WORKSPACE_ID,
        requesterUserId: USER_ID,
        sectorId: SECTOR_ID,
        status: SupportTicketStatus.CLOSED,
      },
    });
    expect(queryBuilder.orderBy).toHaveBeenCalledWith('ticket.subject', 'ASC');
    expect(queryBuilder.addOrderBy).toHaveBeenCalledWith('ticket.id', 'ASC');
    expect(queryBuilder.skip).toHaveBeenCalledWith(30);
    expect(queryBuilder.take).toHaveBeenCalledWith(31);
  });

  it.each([false, true])(
    'scopes requester options to the permitted queue (admin %s)',
    async (isAdmin) => {
      const { service, manager } = setup({
        memberSectorId: SECTOR_ID,
        isAdmin,
      });
      await service.listFilterRequesters(session);
      expect(manager.query).toHaveBeenCalledWith(
        expect.stringContaining('t."sectorId" = $2'),
        [WORKSPACE_ID, isAdmin ? null : SECTOR_ID],
      );
    },
  );

  it('does not expose requester options to users without a queue', async () => {
    const { service, manager } = setup({ memberSectorId: null });
    await expect(service.listFilterRequesters(session)).rejects.toThrow(
      ForbiddenException,
    );
    expect(manager.query).not.toHaveBeenCalled();
  });

  it('filters both lists from local midnight up to the next exclusive midnight', async () => {
    const { service, queryBuilder } = setup({
      memberSectorId: SECTOR_ID,
    });
    const openedFrom = new Date('2026-12-15T00:00:00-03:00');
    const openedBefore = new Date('2026-12-16T00:00:00-03:00');
    const options = { offset: 0, limit: 30, openedFrom, openedBefore };
    const createdAt = And(MoreThanOrEqual(openedFrom), LessThan(openedBefore));

    await service.listMine(session, options);
    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: WORKSPACE_ID,
          requesterUserId: USER_ID,
          createdAt,
        },
      }),
    );
    await service.listQueue(session, { ...options, assignedToMe: false });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({ createdAt });
  });

  it('rejects incomplete or reversed opening ranges', async () => {
    const { service } = setup({ memberSectorId: SECTOR_ID });
    const options = {
      offset: 0,
      limit: 30,
      openedFrom: new Date('2026-12-16'),
    };
    await expect(service.listMine(session, options)).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      service.listQueue(session, {
        ...options,
        assignedToMe: false,
        openedBefore: new Date('2026-12-15'),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it.each(['2026-12-15', '2026-12-31'])(
    'combines opening and inclusive due dates ending on %s in both lists',
    async (dueThrough) => {
      const { service, queryBuilder } = setup({
        memberSectorId: SECTOR_ID,
      });
      const dueFrom = '2026-12-15';
      const openedFrom = new Date('2026-12-01T00:00:00-03:00');
      const openedBefore = new Date('2026-12-16T00:00:00-03:00');
      const options = {
        offset: 0,
        limit: 30,
        openedFrom,
        openedBefore,
        dueFrom,
        dueThrough,
      };
      const createdAt = And(
        MoreThanOrEqual(openedFrom),
        LessThan(openedBefore),
      );
      const dueDate = Between(dueFrom, dueThrough);

      await service.listMine(session, options);
      expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            workspaceId: WORKSPACE_ID,
            requesterUserId: USER_ID,
            createdAt,
            dueDate,
          },
        }),
      );
      await service.listQueue(session, { ...options, assignedToMe: false });
      expect(queryBuilder.andWhere).toHaveBeenCalledWith({ dueDate });
      expect(queryBuilder.andWhere).toHaveBeenCalledWith({ createdAt });
    },
  );

  it.each([
    { range: {}, expected: IsNull() },
    {
      range: { dueFrom: '2026-12-10', dueThrough: '2026-12-12' },
      expected: Or(Between('2026-12-10', '2026-12-12'), IsNull()),
    },
  ])(
    'filters undated tickets with optional range $range in both lists',
    async ({ range, expected }) => {
      const { service, queryBuilder } = setup({
        memberSectorId: SECTOR_ID,
      });
      const options = {
        offset: 0,
        limit: 30,
        includeNoDueDate: true,
        ...range,
      };
      await service.listMine(session, options);
      expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            workspaceId: WORKSPACE_ID,
            requesterUserId: USER_ID,
            dueDate: expected,
          },
        }),
      );
      await service.listQueue(session, { ...options, assignedToMe: false });
      expect(queryBuilder.andWhere).toHaveBeenCalledWith({ dueDate: expected });
    },
  );

  it.each([
    { dueFrom: '2026-12-01', includeNoDueDate: true },
    { dueFrom: '2026-12-01' },
    { dueThrough: '2026-12-01' },
    { dueFrom: '2026-12-02', dueThrough: '2026-12-01' },
    { dueFrom: '2026-02-29', dueThrough: '2026-03-01' },
    { dueFrom: '2026-12-01', dueThrough: '2026-12-31T00:00:00Z' },
  ])('rejects invalid due date ranges %j', async (range) => {
    const { service } = setup({ memberSectorId: SECTOR_ID });
    await expect(
      service.listQueue(session, {
        offset: 0,
        limit: 30,
        assignedToMe: false,
        ...range,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('combines multiple requesters with status, sector and assignee filters before pagination', async () => {
    const { service, queryBuilder } = setup({ memberSectorId: SECTOR_ID });
    const requesterIds = [USER_ID, '10000000-0000-4000-8000-000000000011'];
    const statuses = [SupportTicketStatus.OPEN, SupportTicketStatus.CLOSED];
    await service.listQueue(session, {
      requesterIds,
      statuses,
      assigneeIds: [MEMBER_ID],
      assignedToMe: false,
      offset: 30,
      limit: 31,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      requesterUserId: In(requesterIds),
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      status: In(statuses),
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'ticket."sectorId" = :sectorId',
      { sectorId: SECTOR_ID },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      id: expect.anything(),
    });
    expect(queryBuilder.skip).toHaveBeenCalledWith(30);
  });

  it('includes external requesters on their own or with selected people', async () => {
    const { service, queryBuilder } = setup({ memberSectorId: SECTOR_ID });
    const options = {
      assignedToMe: false,
      includeExternal: true,
      offset: 0,
      limit: 31,
    };
    await service.listQueue(session, options);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      requesterUserId: IsNull(),
    });
    await service.listQueue(session, { ...options, requesterIds: [USER_ID] });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      requesterUserId: Or(In([USER_ID]), IsNull()),
    });
  });

  it('looks up active assignees by workspace profile within the ticket sector', async () => {
    const { service, manager } = setup({ memberSectorId: SECTOR_ID });
    await service.listAssigneeCandidates(session, TICKET_ID);
    const [sql, parameters] = manager.query.mock.calls[0];
    expect(parameters).toEqual([WORKSPACE_ID, SECTOR_ID]);
    expect(sql).toContain('m."supportSectorId" = $2');
    expect(sql).toContain('m."deletedAt" IS NULL');
    expect(sql).toContain('wm."deletedAt" IS NULL');
    expect(sql).toMatch(/wm\."nameFirstName"[\s\S]+u\."firstName"/);
  });

  it('denies the assignee picker to a requester outside the sector', async () => {
    const { service, manager } = setup({ memberSectorId: null });
    await expect(
      service.listAssigneeCandidates(session, TICKET_ID),
    ).rejects.toThrow(ForbiddenException);
    expect(manager.query).not.toHaveBeenCalled();
  });

  it('restricts the assignee picker to the member sector or the requester tickets', async () => {
    const { service, manager } = setup({ memberSectorId: SECTOR_ID });
    await service.listFilterAssignees(session, false);
    expect(manager.query.mock.calls[0][0]).toContain('wm."nameFirstName"');
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('m."supportSectorId" = $2'),
      [WORKSPACE_ID, SECTOR_ID],
    );
    await service.listFilterAssignees(session, true);
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('t."requesterUserId" = $2'),
      [WORKSPACE_ID, USER_ID],
    );
  });

  it('denies queue assignee discovery without sector access', async () => {
    const { service, manager } = setup({ memberSectorId: null });
    await expect(service.listFilterAssignees(session, false)).rejects.toThrow(
      ForbiddenException,
    );
    expect(manager.query).not.toHaveBeenCalled();
  });

  it('filters both lists by any selected assignee before pagination', async () => {
    const { service, queryBuilder } = setup({
      memberSectorId: SECTOR_ID,
    });
    const assigneeIds = [MEMBER_ID, '10000000-0000-4000-8000-000000000009'];
    const options = { assigneeIds, limit: 31, offset: 30 };
    const filter = expect.objectContaining({
      objectLiteralParameters: {
        assignmentWorkspaceId: WORKSPACE_ID,
        assigneeIds,
      },
    });
    await service.listMine(session, options);
    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: WORKSPACE_ID,
          requesterUserId: USER_ID,
          id: filter,
        },
      }),
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(30);
    expect(queryBuilder.take).toHaveBeenCalledWith(31);
    await service.listQueue(session, { ...options, assignedToMe: false });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({ id: filter });
    expect(queryBuilder.take).toHaveBeenCalledWith(31);
  });

  it.each([{ ids: [] }, { ids: [MEMBER_ID] }])(
    'includes unassigned tickets alone or alongside selected members (%j)',
    async ({ ids }) => {
      const { service, queryBuilder } = setup({ memberSectorId: SECTOR_ID });
      await service.listQueue(session, {
        assignedToMe: false,
        offset: 0,
        limit: 31,
        assigneeIds: ids,
        includeUnassigned: true,
      });

      const condition = queryBuilder.andWhere.mock.calls.find(
        ([where]) => where.id,
      )?.[0].id;
      const sql = condition.getSql('ticket.id');
      expect(sql).toContain('NOT EXISTS');
      expect(sql).toContain('ticket.id = a."ticketId"');
      expect(sql).toContain('m."deletedAt" IS NULL');
      expect(sql.includes(' OR ')).toBe(ids.length > 0);
      expect(sql.includes('ANY(:assigneeIds')).toBe(ids.length > 0);
      expect(condition.objectLiteralParameters.assignmentWorkspaceId).toBe(
        WORKSPACE_ID,
      );
    },
  );

  it('matches any selected status alongside the sector and assignee filters in both lists', async () => {
    const { service, queryBuilder } = setup({
      memberSectorId: SECTOR_ID,
    });
    const statuses = [
      SupportTicketStatus.IN_PROGRESS,
      SupportTicketStatus.CLOSED,
    ];
    const options = {
      statuses,
      sectorId: SECTOR_ID,
      includeUnassigned: true,
      offset: 30,
      limit: 31,
    };
    await service.listMine(session, options);
    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: WORKSPACE_ID,
          requesterUserId: USER_ID,
          sectorId: SECTOR_ID,
          status: In(statuses),
          id: expect.anything(),
        },
      }),
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(30);
    expect(queryBuilder.take).toHaveBeenCalledWith(31);
    await service.listQueue(session, { ...options, assignedToMe: false });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      status: In(statuses),
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      id: expect.anything(),
    });
    expect(queryBuilder.andWhere).not.toHaveBeenCalledWith(
      'ticket.status != :status',
      expect.anything(),
    );
  });

  it('restores each list default when all statuses are deselected', async () => {
    const { service, queryBuilder } = setup({
      memberSectorId: SECTOR_ID,
    });
    const options = { statuses: [], offset: 0, limit: 31 };
    await service.listMine(session, options);
    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { workspaceId: WORKSPACE_ID, requesterUserId: USER_ID },
      }),
    );
    await service.listQueue(session, { ...options, assignedToMe: false });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'ticket.status != :status',
      {
        status: SupportTicketStatus.CLOSED,
      },
    );
  });

  it('combines multiple sectors and statuses for admins and requester-scoped tickets', async () => {
    const { service, queryBuilder } = setup({
      memberSectorId: null,
      isAdmin: true,
    });
    const sectorIds = [SECTOR_ID, OTHER_SECTOR_ID];
    const statuses = [SupportTicketStatus.OPEN, SupportTicketStatus.CLOSED];
    const options = { sectorIds, statuses, offset: 30, limit: 31 };
    await service.listMine(session, options);
    expect(queryBuilder.setFindOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: WORKSPACE_ID,
          requesterUserId: USER_ID,
          sectorId: In(sectorIds),
          status: In(statuses),
        },
      }),
    );
    expect(queryBuilder.skip).toHaveBeenCalledWith(30);
    expect(queryBuilder.take).toHaveBeenCalledWith(31);

    await service.listQueue(session, { ...options, assignedToMe: false });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      sectorId: In(sectorIds),
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith({
      status: In(statuses),
    });
  });

  it('rejects a restricted queue request when even one sector is outside the team', async () => {
    const { service, manager } = setup({ memberSectorId: SECTOR_ID });
    await expect(
      service.listQueue(session, {
        sectorIds: [SECTOR_ID, OTHER_SECTOR_ID],
        assignedToMe: false,
        offset: 0,
        limit: 31,
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(manager.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('keeps the team restriction when clearing the sector selection', async () => {
    const { service, queryBuilder } = setup({ memberSectorId: SECTOR_ID });
    await service.listQueue(session, {
      sectorIds: [],
      assignedToMe: false,
      offset: 0,
      limit: 31,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'ticket."sectorId" = :sectorId',
      { sectorId: SECTOR_ID },
    );
  });

  it('groups matching subjects across the queue before pagination', async () => {
    const { queryBuilder, service } = setup({ memberSectorId: SECTOR_ID });
    const options = {
      assignedToMe: false,
      offset: 30,
      limit: 31,
      search: '  10%  ',
      groupDate: '2026-12-16',
    };
    await service.listQueue(session, options);
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('strpos'),
      { search: '10%' },
    );
    expect(queryBuilder.setParameter).toHaveBeenCalledWith(
      'groupDate',
      options.groupDate,
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith(
      expect.stringContaining('CASE'),
      'ASC',
    );
    expect(queryBuilder.addOrderBy).toHaveBeenCalledWith('ticket.id', 'ASC');
    await expect(
      service.listQueue(session, { ...options, groupDate: '2026-02-30' }),
    ).rejects.toThrow('Invalid ticket grouping date');
  });

  it('sorts the queue before pagination and keeps its default status filter', async () => {
    const { queryBuilder, service } = setup({ memberSectorId: SECTOR_ID });

    await service.listQueue(session, {
      assignedToMe: false,
      offset: 30,
      limit: 31,
      sort: SupportTicketSort.SUBJECT_DESC,
    });

    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'ticket.status != :status',
      { status: SupportTicketStatus.CLOSED },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'ticket."sectorId" = :sectorId',
      { sectorId: SECTOR_ID },
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith('ticket.subject', 'DESC');
    expect(queryBuilder.addOrderBy).toHaveBeenCalledWith('ticket.id', 'ASC');
    expect(queryBuilder.skip).toHaveBeenCalledWith(30);
    expect(queryBuilder.take).toHaveBeenCalledWith(31);
  });
});

describe('support ticket form persistence', () => {
  it('lets sector members save the next version and rejects an outdated editor', async () => {
    const { service, sector, manager } = setup({ memberSectorId: SECTOR_ID });

    await expect(
      service.saveForm(session, SECTOR_ID, 2, sector.formFields),
    ).resolves.toMatchObject({ version: 3 });
    expect(manager.update).toHaveBeenCalledWith(
      SupportSectorEntity,
      { id: SECTOR_ID, workspaceId: WORKSPACE_ID },
      expect.objectContaining({ formVersion: 3 }),
    );
    await expect(
      service.saveForm(session, SECTOR_ID, 2, []),
    ).rejects.toMatchObject({
      extensions: { code: 'CONFLICT', reason: 'SUPPORT_TICKET_FORM_CHANGED' },
    });
  });

  it('allows applicants to read the form while restricting editing to the sector and administrators', async () => {
    const { service } = setup({ memberSectorId: null });

    await expect(
      service.getForm(session, SECTOR_ID, false),
    ).resolves.toMatchObject({ version: 2 });
    await expect(
      service.getForm(session, SECTOR_ID, true),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.saveForm(session, SECTOR_ID, 2, []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      setup({ memberSectorId: null, isAdmin: true }).service.saveForm(
        session,
        SECTOR_ID,
        2,
        [],
      ),
    ).resolves.toMatchObject({ version: 3 });
  });

  it('rejects stale and invalid submissions before saving the ticket or any attachments', async () => {
    const { service, manager, attachmentService } = setup({
      memberSectorId: null,
    });
    const draft = {
      sectorId: SECTOR_ID,
      subject: 'Defeito',
      description: 'O notebook não liga',
    };

    await expect(
      service.open(session, { ...draft, formVersion: 1 }),
    ).rejects.toMatchObject({
      extensions: { code: 'CONFLICT', reason: 'SUPPORT_TICKET_FORM_CHANGED' },
    });
    await expect(
      service.open(session, { ...draft, formVersion: 2 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
    expect(attachmentService.stage).not.toHaveBeenCalled();
    expect(attachmentService.promote).not.toHaveBeenCalled();
  });

  it('persists the original form revision and normalized answers with the ticket', async () => {
    const { service, manager, attachmentService } = setup({
      memberSectorId: null,
    });

    await service.open(session, {
      sectorId: SECTOR_ID,
      subject: ' Defeito ',
      description: 'O notebook não liga',
      formVersion: 2,
      answers: { [FIELD_ID]: 0 },
    });

    const snapshot = {
      sectorId: SECTOR_ID,
      version: 2,
      answers: [
        { fieldId: FIELD_ID, label: 'Patrimônio', type: 'NUMBER', value: 0 },
      ],
    };
    expect(attachmentService.promote).toHaveBeenCalledWith(
      manager,
      WORKSPACE_ID,
      snapshot,
      [],
    );
    expect(manager.save).toHaveBeenCalledWith(
      SupportTicketEntity,
      expect.objectContaining({
        subject: 'Defeito',
        requesterUserId: USER_ID,
        formSnapshot: snapshot,
      }),
    );
    expect(manager.insert).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ kind: 'OPENED', notificationPending: true }),
    );
  });

  it('stages uploads outside the transaction and rejects a form changed during storage', async () => {
    const { service, sector, manager, attachmentService, getTransactionDepth } =
      setup({ memberSectorId: null });

    sector.formFields.push({
      id: ATTACHMENT_FIELD_ID,
      label: 'Recibo',
      type: 'ATTACHMENTS',
      required: true,
    });
    attachmentService.readUploads.mockResolvedValue([{ id: FILE_ID }]);
    attachmentService.stage.mockImplementation(async () => {
      expect(getTransactionDepth()).toBe(0);
      sector.formVersion += 1;

      return [{ draftId: FILE_ID, id: FILE_ID, label: 'recibo.pdf' }];
    });

    await expect(
      service.open(session, {
        sectorId: SECTOR_ID,
        subject: 'Defeito',
        description: 'O notebook não liga',
        formVersion: 2,
        answers: { [FIELD_ID]: 0, [ATTACHMENT_FIELD_ID]: [FILE_ID] },
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'CONFLICT', reason: 'SUPPORT_TICKET_FORM_CHANGED' },
    });
    expect(attachmentService.stage).toHaveBeenCalledTimes(1);
    expect(attachmentService.promote).not.toHaveBeenCalled();
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('saves and clears a due date for the sector team', async () => {
    const { service, ticket, manager } = setup({ memberSectorId: SECTOR_ID });
    const result = await service.setDueDate(session, {
      ticketId: TICKET_ID,
      dueDate: '2026-12-20',
      expectedRevision: 1,
    });
    expect(result.applied).toBe(true);
    expect(ticket.dueDate).toBe('2026-12-20');
    expect(ticket.revision).toBe(2);
    expect(manager.insert).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ kind: 'DUE_DATE_CHANGED', body: '2026-12-20' }),
    );
    await service.setDueDate(session, {
      ticketId: TICKET_ID,
      dueDate: null,
      expectedRevision: 2,
    });
    expect(ticket.dueDate).toBeNull();
  });

  it('loads requester and assignee names within the workspace and page', async () => {
    const { service, manager, ticket, queryBuilder } = setup({
      memberSectorId: SECTOR_ID,
    });
    queryBuilder.getMany.mockResolvedValueOnce([ticket]);
    manager.query.mockResolvedValueOnce([
      {
        id: TICKET_ID,
        requesterName: 'Pessoa Solicitante',
        assigneeNames: ['Pessoa Responsável'],
      },
    ]);
    const rows = await service.listMine(session, { offset: 0, limit: 30 });
    expect(manager.query.mock.calls[0][0]).toMatch(
      /json_agg\([\s\S]+wm\."nameFirstName"/,
    );
    expect(rows[0]).toEqual(
      expect.objectContaining({
        requesterName: 'Pessoa Solicitante',
        assigneeNames: ['Pessoa Responsável'],
      }),
    );
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('t."workspaceId" = $1'),
      [WORKSPACE_ID, [TICKET_ID]],
    );
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('wm."nameFirstName"'),
      [WORKSPACE_ID, [TICKET_ID]],
    );
  });

  it('rejects due date changes from a requester outside the team', async () => {
    const { service, manager } = setup({ memberSectorId: null });
    await expect(
      service.setDueDate(session, {
        ticketId: TICKET_ID,
        dueDate: '2026-12-20',
        expectedRevision: 1,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it.each([
    '2026-02-30',
    '2026-13-01',
    'not-a-date',
    '2026-12-20T00:00:00Z',
    '0000-01-01',
  ])('rejects invalid due date %s', async (dueDate) => {
    const { service, manager } = setup({ memberSectorId: SECTOR_ID });
    await expect(
      service.setDueDate(session, {
        ticketId: TICKET_ID,
        dueDate,
        expectedRevision: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('does not overwrite a newer revision', async () => {
    const { service, manager } = setup({ memberSectorId: SECTOR_ID });
    const result = await service.setDueDate(session, {
      ticketId: TICKET_ID,
      dueDate: '2026-12-20',
      expectedRevision: 0,
    });
    expect(result.applied).toBe(false);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('does not change a closed ticket', async () => {
    const { service, ticket, manager } = setup({ memberSectorId: SECTOR_ID });
    ticket.status = SupportTicketStatus.CLOSED;
    await expect(
      service.setDueDate(session, {
        ticketId: TICKET_ID,
        dueDate: null,
        expectedRevision: 1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('only resolves file identifiers attached to an accessible ticket', async () => {
    const { service, ticket } = setup({ memberSectorId: null });

    await expect(
      service.getAttachment(session, TICKET_ID, FILE_ID),
    ).resolves.toEqual({ id: FILE_ID, label: 'recibo.pdf' });
    await expect(
      service.getAttachment(session, TICKET_ID, FIELD_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    ticket.requesterUserId = FIELD_ID;
    await expect(
      service.getAttachment(session, TICKET_ID, FILE_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
