import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { type DataSource, type EntityManager } from 'typeorm';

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
  it('preserves the default order and requester scope in My Tickets', async () => {
    const { manager, service } = setup({ memberSectorId: null });

    await service.listMine(session, { offset: 0, limit: 30 });

    expect(manager.find).toHaveBeenCalledWith(SupportTicketEntity, {
      where: { workspaceId: WORKSPACE_ID, requesterUserId: USER_ID },
      skip: 0,
      take: 30,
      order: { updatedAt: 'DESC', id: 'ASC' },
    });
  });

  it('applies My Tickets filters and sort to the database page', async () => {
    const { manager, service } = setup({ memberSectorId: null });

    await service.listMine(session, {
      offset: 30,
      limit: 31,
      sectorId: SECTOR_ID,
      status: SupportTicketStatus.CLOSED,
      sort: SupportTicketSort.SUBJECT_ASC,
    });

    expect(manager.find).toHaveBeenCalledWith(SupportTicketEntity, {
      where: {
        workspaceId: WORKSPACE_ID,
        requesterUserId: USER_ID,
        sectorId: SECTOR_ID,
        status: SupportTicketStatus.CLOSED,
      },
      skip: 30,
      take: 31,
      order: { subject: 'ASC', id: 'ASC' },
    });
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
    const { service, manager, ticket } = setup({ memberSectorId: SECTOR_ID });
    manager.find.mockResolvedValueOnce([ticket]);
    manager.query.mockResolvedValueOnce([
      {
        id: TICKET_ID,
        requesterName: 'Pessoa Solicitante',
        assigneeNames: ['Pessoa Responsável'],
      },
    ]);
    const rows = await service.listMine(session, { offset: 0, limit: 30 });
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
