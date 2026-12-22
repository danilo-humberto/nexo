import { type DataSource, type EntityManager } from 'typeorm';

import { type WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { type EmailService } from 'src/engine/core-modules/email/email.service';
import { DispatchSupportTicketNotificationsJob } from 'src/engine/core-modules/support-ticket/dispatch-support-ticket-notifications.job';
import { recordSupportTicketEvent } from 'src/engine/core-modules/support-ticket/record-support-ticket-event.util';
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
    sectorId: 'sector',
    createdAt: new Date('2026-12-17T16:55:57Z'),
    kind: SupportTicketEventKind.OPENED,
    status: SupportTicketStatus.OPEN,
  };
  const ticket = {
    sectorId: event.sectorId,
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
    existsBy: jest.fn(),
    query: jest.fn(),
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
    manager.query.mockResolvedValue([]);
    manager.getRepository.mockReturnValue({
      metadata: { findColumnWithPropertyName: () => ({}) },
    });
    query.getMany.mockResolvedValue([event]);
    email.send.mockResolvedValue(undefined);
    manager.findOneByOrFail.mockImplementation(async (entity) =>
      entity === SupportTicketEntity ? ticket : { id: event.workspaceId },
    );
  });

  describe('ticket closure', () => {
    const closure = {
      ...event,
      kind: SupportTicketEventKind.STATUS_CHANGED,
      previousStatus: SupportTicketStatus.RESOLVED,
      status: SupportTicketStatus.CLOSED,
    };

    it.each([
      { external: false, byRequester: true },
      { external: false, byRequester: false },
      { external: true, byRequester: true },
      { external: true, byRequester: false },
    ])(
      'notifies assignees only for requester closures (external=$external, byRequester=$byRequester)',
      async ({ external, byRequester }) => {
        const actorUserWorkspaceId = byRequester
          ? external
            ? null
            : 'member'
          : 'agent';
        query.getMany.mockResolvedValue([{ ...closure, actorUserWorkspaceId }]);
        if (!external) {
          manager.findOneByOrFail.mockResolvedValueOnce({
            ...ticket,
            requesterUserId: 'requester',
            requesterEmail: null,
          });
          manager.findOneBy.mockResolvedValueOnce({
            email: 'ana@example.test',
          });
          manager.existsBy.mockResolvedValueOnce(byRequester);
        }
        manager.query.mockResolvedValue([
          { id: 'assignee', email: 'carlos@example.test' },
        ]);

        await worker.handle();

        if (!external) {
          expect(manager.existsBy).toHaveBeenCalledWith(expect.anything(), {
            workspaceId: event.workspaceId,
            id: actorUserWorkspaceId,
            userId: 'requester',
          });
        }
        expect(email.send).toHaveBeenCalledTimes(byRequester ? 2 : 1);
        expect(email.send.mock.calls[0][0].to.address).toBe(
          external ? ticket.requesterEmail : 'ana@example.test',
        );
        if (!byRequester) {
          expect(manager.query).not.toHaveBeenCalled();
          return;
        }
        const [message, key] = email.send.mock.calls[1];
        expect(key).toBe('support-ticket-ticket-7-assignee-assignee');
        expect(message.to.address).toBe('carlos@example.test');
        expect(message.subject).toBe('Nexo | O solicitante fechou o chamado.');
        for (const content of [message.text, message.html]) {
          expect(content).toContain('O solicitante fechou o chamado');
          expect(content).toContain(
            'https://nexo.example.test/chamados/ticket',
          );
          expect(content).not.toContain('tracking-test-only');
          expect(content).not.toContain('continuar o atendimento');
        }
      },
    );
  });

  it.each([true, false])(
    'notifies each sector member separately on opening (external=%s)',
    async (external) => {
      const requester = external
        ? ticket.requesterEmail
        : 'carlos@example.test';
      const actor = external ? null : 'carlos-member';
      query.getMany.mockResolvedValueOnce([
        { ...event, actorUserWorkspaceId: actor },
      ]);
      if (!external) {
        manager.findOneByOrFail.mockResolvedValueOnce({
          ...ticket,
          requesterEmail: null,
          requesterUserId: 'carlos',
        });
        manager.findOneBy.mockResolvedValueOnce({ email: requester });
      }
      manager.query.mockResolvedValueOnce(
        ['a', 'b'].map((id) => ({ id, email: id + '@example.test' })),
      );
      await worker.handle();
      expect(manager.query).toHaveBeenCalledWith(expect.any(String), [
        event.workspaceId,
        event.ticketId,
        event.sectorId,
        external ? null : 'carlos',
        actor,
        requester,
        'opening',
      ]);
      expect(email.send).toHaveBeenCalledTimes(3);
      expect(email.send.mock.calls[0][0].to.address).toBe(requester);
      for (const [message, key] of email.send.mock.calls.slice(1)) {
        expect(message.subject).toBe('Nexo | Novo chamado no seu setor.');
        expect(key).toBe(
          'support-ticket-ticket-7-sector-' + message.to.address.split('@')[0],
        );
        for (const part of [message.text, message.html]) {
          expect(part).toContain('/chamados/ticket');
          expect(part).not.toContain('tracking-test-only');
          expect(part).not.toContain('Você é responsável');
          expect(part).not.toContain('Este link é pessoal');
        }
      }
    },
  );

  it('queues a transfer even when the ticket stays open and sends separate destination links', async () => {
    const insert = jest.fn();
    await recordSupportTicketEvent(
      { insert, update: jest.fn() } as unknown as EntityManager,
      {
        ...ticket,
        id: event.ticketId,
        workspaceId: event.workspaceId,
        status: event.status,
        revision: 6,
      } as SupportTicketEntity,
      { sectorId: 'old', status: event.status },
      'sender',
      SupportTicketEventKind.FORWARDED,
    );
    const forwarded = insert.mock.calls[0][1];
    expect(forwarded.notificationPending).toBe(true);
    query.getMany.mockResolvedValueOnce([forwarded]);
    manager.query.mockResolvedValueOnce([
      { id: 'dest', email: 'dest@example.test' },
    ]);
    await worker.handle();
    expect(manager.query.mock.calls[0][1]).toEqual([
      'workspace',
      'ticket',
      'sector',
      null,
      'sender',
      ticket.requesterEmail,
      'forwarded',
    ]);
    expect(email.send).toHaveBeenCalledTimes(2);
    expect(email.send.mock.calls[0][0].subject).toContain(
      'Seu chamado foi encaminhado',
    );
    const [message, key] = email.send.mock.calls[1];
    expect(key).toBe('support-ticket-ticket-7-sector-dest');
    expect(message.subject).toContain('Novo chamado encaminhado ao seu setor');
    expect(message.html).toContain('/chamados/ticket');
    expect(message.html).not.toContain('tracking-test-only');
    expect(message.html).not.toContain('Você é responsável');
  });

  it.each(['OPENED', 'FORWARDED', 'REQUESTER_REPLIED'])(
    'skips stale %s sector alerts when a ticket moved before dispatch',
    async (kind) => {
      query.getMany.mockResolvedValueOnce([{ ...event, kind }]);
      manager.findOneByOrFail.mockResolvedValueOnce({
        ...ticket,
        sectorId: 'other',
      });
      await worker.handle();
      expect(manager.query).not.toHaveBeenCalled();
      expect(email.send).toHaveBeenCalledTimes(1);
    },
  );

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
        actorUserWorkspaceId: 'agent',
      },
    ]);

    await worker.handle();

    const { html, text } = email.send.mock.calls[0][0];

    expect(html).toContain('A equipe respondeu ao seu chamado');
    expect(html).toContain('Aguardando solicitante');
    expect(html).toContain('/acompanhar/ticket#tracking-test-only');
    expect(text).toContain('/acompanhar/ticket#tracking-test-only');
    expect(html).not.toContain('Mensagem exclusiva do chamado');
    expect(manager.query).not.toHaveBeenCalled();
    expect(text).toContain('A equipe respondeu');
  });

  it('names the actual author only in the internal reply body', async () => {
    query.getMany.mockResolvedValueOnce([
      {
        ...event,
        workspaceId: '10000000-0000-4000-8000-000000000001',
        kind: SupportTicketEventKind.TEAM_REPLIED,
        actorUserWorkspaceId: 'agent',
      },
    ]);
    manager.findOneByOrFail.mockResolvedValueOnce({
      ...ticket,
      requesterEmail: null,
      requesterUserId: 'requester',
    });
    manager.findOneBy.mockResolvedValueOnce({ email: 'ana@example.test' });
    manager.query.mockResolvedValueOnce([
      { id: 'agent', name: 'Carlos Oliveira' },
    ]);
    await worker.handle();
    const { subject, text, html } = email.send.mock.calls[0][0];
    expect(subject).not.toContain('Carlos');
    for (const body of [text, html]) {
      expect(body).toContain('Carlos Oliveira respondeu ao seu chamado');
      expect(body).not.toContain('Este link é pessoal');
      expect(body).toContain('/meus-chamados/ticket');
    }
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
      for (const part of [html, text]) {
        expect(part).toContain('Aviso de segurança');
        expect(part).toContain(
          'Este link é pessoal e permite consultar seu chamado. Por segurança, não o compartilhe com terceiros.',
        );
        expect(part.match(/Este link é pessoal/g)).toHaveLength(1);
      }
      expect(html.indexOf('Aviso de segurança')).toBeLessThan(
        html.indexOf('Acompanhar chamado'),
      );
      expect(html).not.toContain('Twenty');
      expect(text).toContain('Protocolo: ticket');
    },
  );

  it.each([
    ['STATUS_CHANGED', 'RESOLVED', 'reabriu o chamado', 3],
    ['REQUESTER_REPLIED', 'WAITING_FOR_REQUESTER', 'enviou uma mensagem', 3],
    ['REQUESTER_REPLIED', 'IN_PROGRESS', 'enviou uma mensagem', 2],
  ] as const)(
    'routes %s from %s to each assignee separately',
    async (kind, previousStatus, notice, count) => {
      query.getMany.mockResolvedValueOnce([
        {
          ...event,
          kind,
          previousStatus,
          status: 'IN_PROGRESS',
          body: 'conteúdo privado',
        },
      ]);
      manager.query.mockResolvedValueOnce([
        { id: 'a', email: 'a@example.test' },
        { id: 'b', email: 'b@example.test' },
      ]);

      await worker.handle();

      expect(email.send).toHaveBeenCalledTimes(count);
      expect(manager.query.mock.calls[0][1].at(-1)).toBe(
        kind === 'STATUS_CHANGED' ? 'reopened' : 'reply',
      );
      expect(tracking.issue).toHaveBeenCalledTimes(count - 2);
      for (const id of ['a', 'b']) {
        expect(email.send).toHaveBeenCalledWith(
          expect.objectContaining({
            to: { name: '', address: `${id}@example.test` },
            subject: expect.stringContaining(notice),
            text: expect.stringContaining('/chamados/ticket'),
            html: expect.stringContaining(
              'href="https://nexo.example.test/chamados/ticket"',
            ),
          }),
          `support-ticket-ticket-7-assignee-${id}`,
        );
      }
      for (const [message] of email.send.mock.calls.slice(-2)) {
        for (const body of [message.html, message.text]) {
          expect(body).toContain(notice);
          expect(body).not.toContain('tracking-test-only');
          expect(body).not.toContain('conteúdo privado');
        }
      }
    },
  );

  it('alerts the sector for an unassigned reply without claiming ownership', async () => {
    query.getMany.mockResolvedValueOnce([
      {
        ...event,
        kind: 'REQUESTER_REPLIED',
        previousStatus: 'OPEN',
        body: 'private body',
      },
    ]);
    manager.query.mockResolvedValueOnce(
      ['a', 'b'].map((id) => ({
        id,
        email: id + '@example.test',
        unassigned: true,
      })),
    );
    await worker.handle();
    expect(email.send.mock.calls.map(([m]) => m.to.address)).toEqual([
      'a@example.test',
      'b@example.test',
    ]);
    for (const [message] of email.send.mock.calls) {
      expect(message.html).toContain('sem responsável');
      expect(message.html).not.toContain('Você é responsável');
      expect(message.html).toContain('/chamados/ticket');
      expect(message.html).not.toContain('private body');
      expect(message.html).not.toContain('tracking-test-only');
    }
  });

  it('finishes a reply without eligible members without notifying the requester', async () => {
    query.getMany.mockResolvedValueOnce([
      {
        ...event,
        kind: 'REQUESTER_REPLIED',
        previousStatus: 'OPEN',
      },
    ]);
    await worker.handle();
    expect(email.send).not.toHaveBeenCalled();
    expect(manager.update).toHaveBeenCalledTimes(1);
  });

  it('reuses the per-assignee job ID when a handoff fails', async () => {
    query.getMany.mockResolvedValue([
      {
        ...event,
        kind: 'REQUESTER_REPLIED',
        previousStatus: 'OPEN',
      },
    ]);
    manager.query.mockResolvedValue([{ id: 'a', email: 'a@example.test' }]);
    email.send.mockRejectedValueOnce(new Error('Queue unavailable'));
    await expect(worker.handle()).rejects.toThrow('Queue unavailable');
    expect(manager.update).not.toHaveBeenCalled();
    await worker.handle();
    expect(email.send.mock.calls.map(([, id]) => id)).toEqual([
      'support-ticket-ticket-7-assignee-a',
      'support-ticket-ticket-7-assignee-a',
    ]);
  });

  it('keeps a pending event if the email queue is unavailable', async () => {
    email.send.mockRejectedValueOnce(new Error('Queue unavailable'));

    await expect(worker.handle()).rejects.toThrow('Queue unavailable');
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('confirms an internal opening with the original sector and local time', async () => {
    manager.findOneByOrFail.mockImplementation(async (entity) =>
      entity === SupportTicketEntity
        ? { ...ticket, requesterEmail: null, requesterUserId: 'requester' }
        : { id: event.workspaceId },
    );
    manager.findOneBy.mockImplementation(async (entity) =>
      entity === UserEntity
        ? { email: 'requester@example.test' }
        : { name: 'GTI' },
    );

    await worker.handle();

    expect(email.send).toHaveBeenCalledTimes(1);
    const [message] = email.send.mock.calls[0];
    expect(message.to.address).toBe('requester@example.test');
    for (const body of [message.text, message.html]) {
      expect(body).toContain('Setor: GTI');
      expect(body).toContain('17/12/2026, 13:55');
      expect(body).toContain('/meus-chamados/ticket');
    }
    expect(tracking.issue).not.toHaveBeenCalled();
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
      disabled: false,
      userWorkspaces: { workspaceId: event.workspaceId, isDisabled: false },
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
