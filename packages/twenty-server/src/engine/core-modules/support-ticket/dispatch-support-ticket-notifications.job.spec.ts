import { type DataSource } from 'typeorm';

import { type WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { type EmailService } from 'src/engine/core-modules/email/email.service';
import { DispatchSupportTicketNotificationsJob } from 'src/engine/core-modules/support-ticket/dispatch-support-ticket-notifications.job';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { type SupportTicketTrackingTokenService } from 'src/engine/core-modules/support-ticket/support-ticket-tracking-token.service';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UserEntity } from 'src/engine/core-modules/user/user.entity';

describe('DispatchSupportTicketNotificationsJob', () => {
  const event = {
    workspaceId: 'workspace',
    ticketId: 'ticket',
    revision: 7,
    kind: SupportTicketEventKind.OPENED,
    status: SupportTicketStatus.OPEN,
  };
  const ticket = {
    subject: 'QA ticket',
    requesterEmail: 'external@example.test',
    requesterUserId: null,
  };
  const query = {
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    setLock: jest.fn().mockReturnThis(),
    setOnLocked: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };
  const manager = {
    getRepository: jest.fn(),
    createQueryBuilder: jest.fn().mockReturnValue(query),
    findOneByOrFail: jest.fn(),
    findOneBy: jest.fn(),
    update: jest.fn(),
  };
  const email = { send: jest.fn() };
  const domains = {
    buildWorkspaceURL: jest.fn(
      ({ pathname, hash }: { pathname: string; hash?: string }) =>
        new URL(
          pathname + (hash ? `#${hash}` : ''),
          'https://nexo.example.test',
        ),
    ),
  };
  const tracking = { issue: jest.fn().mockReturnValue('tracking-test-only') };
  const worker = new DispatchSupportTicketNotificationsJob(
    {
      transaction: (operation: (managerValue: typeof manager) => unknown) =>
        operation(manager),
    } as unknown as DataSource,
    email as unknown as EmailService,
    domains as unknown as WorkspaceDomainsService,
    tracking as unknown as SupportTicketTrackingTokenService,
    {
      get: (key: string) =>
        key === 'SERVER_URL'
          ? 'https://nexo.example.test'
          : 'support@example.test',
    } as unknown as TwentyConfigService,
  );

  beforeAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    manager.getRepository.mockReturnValue({
      metadata: { findColumnWithPropertyName: () => ({}) },
    });
    query.getMany.mockResolvedValue([event]);
    email.send.mockResolvedValue(undefined);
    manager.findOneByOrFail.mockImplementation(async (entity) =>
      entity === SupportTicketEntity ? ticket : { id: event.workspaceId },
    );
  });

  it('queues the opening email with a ticket-bound link and tracks the handoff', async () => {
    await worker.handle();

    expect(query.setOnLocked).toHaveBeenCalledWith('skip_locked');
    expect(tracking.issue).toHaveBeenCalledWith(
      event.workspaceId,
      event.ticketId,
    );
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({
        redactContentInLogs: true,
        html: expect.stringContaining(
          'href="https://nexo.example.test/central-de-chamados/workspace/acompanhar/ticket#tracking-test-only"',
        ),
        to: { name: '', address: 'external@example.test' },
        text: expect.stringContaining(
          '/central-de-chamados/workspace/acompanhar/ticket#tracking-test-only',
        ),
      }),
      'support-ticket-ticket-7',
    );
    expect(manager.update).toHaveBeenCalledWith(
      SupportTicketEventEntity,
      {
        workspaceId: event.workspaceId,
        ticketId: event.ticketId,
        revision: event.revision,
      },
      { notificationPending: false },
    );
  });

  it('renders the opening template with the Nexo logo and escapes the subject', async () => {
    manager.findOneByOrFail.mockImplementation(async (entity) =>
      entity === SupportTicketEntity
        ? { ...ticket, subject: '<Cadastro & acesso>' }
        : { id: event.workspaceId },
    );

    await worker.handle();

    const html = email.send.mock.calls[0][0].html;

    expect(html).toContain('/images/branding/nexo-logo.png');
    expect(html).toContain('Acompanhar chamado');
    expect(html).toContain('&lt;Cadastro &amp; acesso&gt;');
    expect(html).not.toContain('<Cadastro & acesso>');
  });

  it('waits for the migrated schema metadata before enqueueing email', async () => {
    manager.getRepository.mockReturnValue({
      metadata: { findColumnWithPropertyName: () => undefined },
    });

    await worker.handle();

    expect(manager.createQueryBuilder).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
  });

  it('renders a reply notice with the external link and status at the time of the reply', async () => {
    query.getMany.mockResolvedValue([
      {
        ...event,
        kind: SupportTicketEventKind.TEAM_REPLIED,
        status: SupportTicketStatus.WAITING_FOR_REQUESTER,
        body: 'Mensagem exclusiva do chamado',
      },
    ]);

    await worker.handle();

    const { html, text } = email.send.mock.calls[0][0];

    expect(html).toContain('A equipe respondeu ao seu chamado');
    expect(html).toContain('Aguardando solicitante');
    expect(html).toContain('/acompanhar/ticket#tracking-test-only');
    expect(text).toContain('/acompanhar/ticket#tracking-test-only');
    expect(html).not.toContain('Mensagem exclusiva do chamado');
  });

  it.each([
    ['OPENED', null, 'OPEN', 'opening'],
    ['TEAM_REPLIED', 'IN_PROGRESS', 'WAITING_FOR_REQUESTER', 'reply'],
    ['FORWARDED', 'IN_PROGRESS', 'OPEN', 'forwarded'],
    ['STATUS_CHANGED', 'OPEN', 'IN_PROGRESS', 'progress'],
    ['STATUS_CHANGED', 'IN_PROGRESS', 'WAITING_FOR_REQUESTER', 'waiting'],
    ['REQUESTER_REPLIED', 'WAITING_FOR_REQUESTER', 'IN_PROGRESS', 'resumed'],
    ['STATUS_CHANGED', 'IN_PROGRESS', 'RESOLVED', 'resolved'],
    ['STATUS_CHANGED', 'RESOLVED', 'IN_PROGRESS', 'reopened'],
    ['STATUS_CHANGED', 'RESOLVED', 'CLOSED', 'closed'],
  ])(
    'illustrates %s from %s to %s with %s',
    async (kind, previousStatus, status, asset) => {
      query.getMany.mockResolvedValue([
        { ...event, kind, previousStatus, status },
      ]);
      await worker.handle();
      const { html, text } = email.send.mock.calls[0][0];
      expect(html).toContain(
        'https://nexo.example.test/images/branding/email/' + asset + '.png',
      );
      expect(html).toContain('Protocolo');
      expect(html).not.toContain('Twenty');
      expect(text).toContain('Protocolo: ticket');
    },
  );

  it('keeps a pending event if the email queue is unavailable', async () => {
    email.send.mockRejectedValueOnce(new Error('Queue unavailable'));

    await expect(worker.handle()).rejects.toThrow('Queue unavailable');
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('sends the internal requester to the authenticated detail page', async () => {
    query.getMany.mockResolvedValue([
      {
        ...event,
        kind: SupportTicketEventKind.STATUS_CHANGED,
        status: SupportTicketStatus.IN_PROGRESS,
      },
    ]);
    manager.findOneByOrFail.mockImplementation(async (entity) =>
      entity === SupportTicketEntity
        ? { ...ticket, requesterEmail: null, requesterUserId: 'requester' }
        : { id: event.workspaceId },
    );
    manager.findOneBy.mockResolvedValue({ email: 'requester@example.test' });

    await worker.handle();

    expect(manager.findOneBy).toHaveBeenCalledWith(UserEntity, {
      id: 'requester',
    });
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: { name: '', address: 'requester@example.test' },
        text: expect.stringContaining('/meus-chamados/ticket'),
        html: expect.stringContaining(
          'href="https://nexo.example.test/meus-chamados/ticket"',
        ),
      }),
      'support-ticket-ticket-7',
    );
    expect(tracking.issue).not.toHaveBeenCalled();
    expect(email.send.mock.calls[0][0].html).toContain('O atendimento começou');
    expect(email.send.mock.calls[0][0].html).toContain('Em atendimento');
  });
});
