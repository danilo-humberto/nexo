import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { type DataSource } from 'typeorm';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { type SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { PublicSupportTicketService } from 'src/engine/core-modules/support-ticket/public-support-ticket.service';
import { type SupportTicketAttachmentService } from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import {
  SupportTicketStatus,
  SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketTrackingTokenService } from 'src/engine/core-modules/support-ticket/support-ticket-tracking-token.service';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

const workspaceId = '11111111-1111-4111-8111-111111111111';
const ticketId = '22222222-2222-4222-8222-222222222222';
const sectorId = '33333333-3333-4333-8333-333333333333';
const submissionId = '44444444-4444-4444-8444-444444444444';
const input = {
  name: '  Mariana Souza  ',
  email: 'qa@example.test',
  subject: 'Test ticket',
  description: 'Test description',
  sectorId,
  submissionId,
  formVersion: 0,
  answers: {},
};

describe('PublicSupportTicketService', () => {
  const config = {
    get: jest.fn(() => 'test-key'),
  } as unknown as TwentyConfigService;
  const tokens = new SupportTicketTrackingTokenService(config);
  const access = {
    workspaceId,
    ticketId,
    token: tokens.issue(workspaceId, ticketId),
  };
  const manager = {
    findOneBy: jest.fn(),
    query: jest.fn(),
    save: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    find: jest.fn(),
  };
  const dataSource = {
    manager,
    transaction: jest.fn((operation: (value: typeof manager) => unknown) =>
      operation(manager),
    ),
  } as unknown as DataSource;
  const sectors = {
    assertEnabled: jest.fn(),
  } as unknown as SupportSectorService;
  const attachments = { readUploads: jest.fn(), promote: jest.fn() };
  const service = new PublicSupportTicketService(
    dataSource,
    sectors,
    attachments as unknown as SupportTicketAttachmentService,
    tokens,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    attachments.readUploads.mockResolvedValue([]);
    manager.findOneBy.mockResolvedValue(null);
  });

  it('exposes only a team label, never actor names or IDs on public tracking', async () => {
    manager.findOneBy.mockResolvedValueOnce({
      id: ticketId,
      workspaceId,
      externalRequesterName: 'Mariana Souza',
      requesterEmail: input.email,
    });
    manager.find.mockResolvedValueOnce([
      {
        revision: 2,
        kind: 'TEAM_REPLIED',
        actorName: 'Carlos Oliveira',
        actorUserWorkspaceId: 'internal-id',
        body: 'Olá',
        createdAt: '2026-12-17',
      },
    ]);
    const detail = await service.detail(access);
    expect(detail).not.toHaveProperty('requesterEmail');
    expect(detail).not.toHaveProperty('externalRequesterName');
    const { messages } = detail;
    expect(messages).toEqual([
      { revision: 2, fromTeam: true, body: 'Olá', createdAt: '2026-12-17' },
    ]);
  });

  it.each([undefined, '   ', 'a'.repeat(161), 'Nome\nSobrenome'])(
    'rejects an invalid requester name before reading uploads (%p)',
    async (name) => {
      await expect(
        service.open(workspaceId, { ...input, name }, []),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(attachments.readUploads).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
    },
  );

  it('validates email before accessing upload storage', async () => {
    await expect(
      service.open(workspaceId, { ...input, email: 'invalid' }, []),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(attachments.readUploads).not.toHaveBeenCalled();
  });

  it('confirms a completed submission without reading uploads or creating a second ticket', async () => {
    manager.findOneBy.mockResolvedValue({
      id: ticketId,
      requesterEmail: input.email,
    });

    await expect(service.open(workspaceId, input, [])).resolves.toEqual({
      id: ticketId,
    });
    expect(manager.findOneBy).toHaveBeenCalledWith(SupportTicketEntity, {
      workspaceId,
      externalSubmissionId: submissionId,
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(attachments.readUploads).not.toHaveBeenCalled();
  });

  it('rechecks the submission after acquiring the same workspace lock used by intake and form updates', async () => {
    manager.findOneBy
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: ticketId, requesterEmail: input.email });

    await expect(service.open(workspaceId, input, [])).resolves.toEqual({
      id: ticketId,
    });
    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('rejects a disabled destination even if the client previously loaded its form', async () => {
    await expect(service.open(workspaceId, input, [])).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(manager.findOneBy).toHaveBeenCalledWith(SupportSectorEntity, {
      workspaceId,
      id: sectorId,
      isActive: true,
      acceptsExternalRequests: true,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('records the external request and its pending email in the same transaction', async () => {
    manager.findOneBy
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: sectorId,
        formVersion: 0,
        formFields: [],
      });
    manager.save.mockImplementation(async (_, value) => ({
      ...value,
      id: ticketId,
    }));

    await expect(service.open(workspaceId, input, [])).resolves.toEqual({
      id: ticketId,
    });
    expect(manager.save).toHaveBeenCalledWith(
      SupportTicketEntity,
      expect.objectContaining({
        workspaceId,
        requesterUserId: null,
        externalRequesterName: 'Mariana Souza',
        requesterEmail: input.email,
        status: SupportTicketStatus.OPEN,
      }),
    );
    expect(manager.insert).toHaveBeenCalledWith(
      SupportTicketEventEntity,
      expect.objectContaining({
        workspaceId,
        ticketId,
        notificationPending: true,
        actorUserWorkspaceId: null,
      }),
    );
  });

  it('does not allow a tracking token to read, reply, transition or download in a different ticket or workspace', async () => {
    for (const wrong of [
      { ...access, ticketId: sectorId },
      { ...access, workspaceId: sectorId },
    ]) {
      await expect(service.detail(wrong)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.reply(wrong, 'Reply')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(
        service.transition(wrong, SupportTicketTransition.CLOSE),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.attachment(wrong, sectorId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    }
    expect(manager.findOneBy).not.toHaveBeenCalled();
  });

  it('queues a requester reply even without a status change', async () => {
    manager.findOneBy.mockResolvedValue({
      workspaceId,
      id: ticketId,
      sectorId,
      status: SupportTicketStatus.IN_PROGRESS,
      revision: 2,
    });
    await service.reply(access, 'Reply');
    expect(manager.insert).toHaveBeenCalledWith(
      SupportTicketEventEntity,
      expect.objectContaining({
        kind: 'REQUESTER_REPLIED',
        notificationPending: true,
        previousStatus: SupportTicketStatus.IN_PROGRESS,
      }),
    );
  });

  it('allows a requester reply to resume the ticket and queues its status notification', async () => {
    manager.findOneBy.mockResolvedValue({
      workspaceId,
      id: ticketId,
      sectorId,
      status: SupportTicketStatus.WAITING_FOR_REQUESTER,
      revision: 1,
    });
    await expect(service.reply(access, 'Reply')).resolves.toBe(true);
    expect(manager.insert).toHaveBeenCalledWith(
      SupportTicketEventEntity,
      expect.objectContaining({
        status: SupportTicketStatus.IN_PROGRESS,
        notificationPending: true,
      }),
    );
  });

  it('refuses staff transitions through a valid public link', async () => {
    manager.findOneBy.mockResolvedValue({
      workspaceId,
      id: ticketId,
      status: SupportTicketStatus.OPEN,
    });
    await expect(
      service.transition(access, SupportTicketTransition.RESOLVE),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(manager.insert).not.toHaveBeenCalled();
  });
});
