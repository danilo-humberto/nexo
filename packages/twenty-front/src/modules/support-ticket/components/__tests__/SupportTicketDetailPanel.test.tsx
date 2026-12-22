import { MockedProvider } from '@apollo/client/testing/react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SupportTicketDetailPanel } from '@/support-ticket/components/SupportTicketDetailPanel';
import { SUPPORT_TICKET_POLLING_OPTIONS } from '@/support-ticket/constants/supportTicketPollingOptions';
import {
  FORWARD_SUPPORT_TICKET,
  TRANSITION_SUPPORT_TICKET,
  REPLY_TO_SUPPORT_TICKET,
  SET_SUPPORT_TICKET_ASSIGNEE,
  SET_SUPPORT_TICKET_DUE_DATE,
  SUPPORT_TICKET_DETAIL,
  SUPPORT_TICKET_CANDIDATES,
  type SupportTicketDetail,
} from '@/support-ticket/graphql/supportTickets';

jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => children,
}));
jest.mock('remark-gfm', () => ({ __esModule: true, default: jest.fn() }));

const renderTicket = async (
  status: SupportTicketDetail['ticket']['status'],
  team: boolean,
  conflict = false,
  dueDate: string | null = null,
  external?: { name: string | null; email: string },
) => {
  const createdAt = '2026-12-15T13:36:00Z';
  const variables = { ticketId: 'ticket' };
  const detail: SupportTicketDetail = {
    ticket: {
      id: 'ticket',
      sectorId: 'it',
      requesterUserId: external ? null : 'requester',
      requesterName: external ? external.name : 'Ana',
      requesterEmail: external?.email ?? null,
      subject: 'HML 1215',
      description: 'Teste',
      createdAt,
      updatedAt: createdAt,
      dueDate,
      revision: 1,
      status,
      assigneeNames: [],
    },
    events: [
      {
        revision: 1,
        createdAt,
        kind: 'OPENED',
        actorName: 'Ana Silva',
        body: null,
        status,
        sectorId: 'it',
      },
    ],
    formSnapshot: null,
    assigneeUserWorkspaceIds: [],
  };
  const onChanged = jest.fn();
  const assignment = (
    id: string,
    assigned: boolean,
    expectedRevision: number,
    ids: string[],
  ) => ({
    request: {
      query: SET_SUPPORT_TICKET_ASSIGNEE,
      variables: {
        ...variables,
        assigneeUserWorkspaceId: id,
        assigned,
        expectedRevision,
      },
    },
    delay: 100,
    result: {
      data: {
        setSupportTicketAssignee: {
          applied: !conflict,
          detail: {
            ...detail,
            assigneeUserWorkspaceIds: conflict ? [] : ids,
            ticket: {
              ...detail.ticket,
              revision: expectedRevision + 1,
              assigneeNames: conflict
                ? []
                : ids.map((assigneeId) =>
                    assigneeId === 'agent' ? 'Bia' : 'José',
                  ),
            },
          },
        },
      },
    },
  });
  render(
    <MockedProvider
      mocks={[
        assignment('agent', true, 1, ['agent']),
        assignment('agent2', true, 2, ['agent', 'agent2']),
        assignment('agent', false, 3, ['agent2']),
        {
          request: {
            query: TRANSITION_SUPPORT_TICKET,
            variables: { ...variables, action: 'START' },
          },
          result: {
            data: {
              transitionSupportTicket: {
                ...detail,
                ticket: {
                  ...detail.ticket,
                  status: 'IN_PROGRESS',
                  revision: 2,
                },
              },
            },
          },
        },
        {
          request: {
            query: FORWARD_SUPPORT_TICKET,
            variables: { ...variables, sectorId: 'hr' },
          },
          result: {
            data: {
              forwardSupportTicket: {
                ...detail,
                ticket: { ...detail.ticket, sectorId: 'hr', revision: 2 },
              },
            },
          },
        },
        {
          request: { query: SUPPORT_TICKET_DETAIL, variables },
          result: { data: { supportTicket: detail } },
        },
        {
          request: { query: SUPPORT_TICKET_DETAIL, variables },
          delay: 100,
          result: {
            data: {
              supportTicket: {
                ...detail,
                ticket: {
                  ...detail.ticket,
                  revision: 3,
                  status: 'IN_PROGRESS',
                  assigneeNames: ['Carlos Oliveira'],
                },
                assigneeUserWorkspaceIds: ['agent'],
              },
            },
          },
        },
        {
          request: { query: SUPPORT_TICKET_CANDIDATES, variables },
          result: {
            data: {
              supportTicketAssigneeCandidates: [
                { userWorkspaceId: 'agent', displayName: 'Bia' },
                { userWorkspaceId: 'agent2', displayName: 'José' },
              ],
            },
          },
        },
        {
          request: {
            query: REPLY_TO_SUPPORT_TICKET,
            variables: { ...variables, body: '**Teste**' },
          },
          result: {
            data: {
              replyToSupportTicket: {
                ...detail,
                events: [
                  ...detail.events,
                  {
                    revision: 2,
                    createdAt,
                    kind: 'REQUESTER_REPLIED',
                    actorName: 'Ana Silva',
                    body: '**Teste**',
                    status,
                    sectorId: 'it',
                  },
                ],
              },
            },
          },
        },
        {
          request: {
            query: SET_SUPPORT_TICKET_DUE_DATE,
            variables: {
              ...variables,
              expectedRevision: 1,
              dueDate: '2026-12-20',
            },
          },
          result: {
            data: {
              setSupportTicketDueDate: {
                applied: false,
                detail: {
                  ...detail,
                  ticket: {
                    ...detail.ticket,
                    revision: 2,
                    dueDate: '2026-12-21',
                  },
                },
              },
            },
          },
        },
      ]}
    >
      <SupportTicketDetailPanel
        ticketId="ticket"
        access={{
          isAdmin: false,
          userId: team ? 'agent' : 'requester',
          sectorId: team ? 'it' : null,
        }}
        destinations={[
          { id: 'it', name: 'GTI' },
          { id: 'hr', name: 'RH' },
        ]}
        showSplitLayout
        onChanged={onChanged}
      />
    </MockedProvider>,
  );
  await screen.findByText('HML 1215');
  return onChanged;
};

it.each(['Mariana Souza', null])(
  'shows the external contact to the team (name: %s)',
  async (name) => {
    const email = 'mariana.souza@example.test';
    await renderTicket('OPEN', true, false, null, { name, email });
    expect(screen.getByText(email)).toBeInTheDocument();
    if (name) expect(screen.getByText(name)).toBeInTheDocument();
  },
);

it('refreshes a remote update after a local change without losing the draft', async () => {
  jest.useFakeTimers();
  try {
    const changed = await renderTicket('OPEN', true);
    fireEvent.click(
      screen.getByRole('button', { name: /Start work|Iniciar atendimento/i }),
    );
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    const area = screen.getByRole('textbox');
    fireEvent.change(area, { target: { value: 'Rascunho' } });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(
        SUPPORT_TICKET_POLLING_OPTIONS.pollInterval + 200,
      );
    });
    expect(screen.getByText('Carlos Oliveira')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('Rascunho');
    expect(changed).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

it.each([true, false])(
  'marks a late ticket in the heading (team: %s)',
  async (team) => {
    await renderTicket('IN_PROGRESS', team, false, '2000-01-01');
    expect(screen.getByText(/Em atraso|Overdue/i)).toBeVisible();
  },
);

it.each(['RESOLVED', 'CLOSED'] as const)(
  'hides the overdue warning on %s tickets',
  async (status) => {
    await renderTicket(status, false, false, '2000-01-01');
    expect(screen.queryByText(/Em atraso|Overdue/i)).not.toBeInTheDocument();
  },
);

it('keeps the composer and team controls hidden on closed tickets', async () => {
  await renderTicket('CLOSED', true);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.getByRole('log')).toBeInTheDocument();
});

it('allows a requester to format and send a reply without team permissions', async () => {
  const changed = await renderTicket('OPEN', false);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  const area = screen.getByRole<HTMLTextAreaElement>('textbox');
  fireEvent.change(area, { target: { value: 'Teste' } });
  area.setSelectionRange(0, 5);
  fireEvent.click(screen.getByRole('button', { name: /Bold|Negrito/i }));
  expect(area).toHaveValue('**Teste**');
  fireEvent.submit(area.closest('form')!);
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
  expect(area).toHaveValue('');
  expect(screen.getByRole('log')).toHaveTextContent('**Teste**');
  expect(screen.getByRole('log')).toHaveTextContent('Ana Silva');
  expect(screen.getByRole('log')).toHaveTextContent(/Solicitante|Requester/i);
});

it('starts with history collapsed and allows toggling it', async () => {
  const user = userEvent.setup();
  await renderTicket('OPEN', true);
  const summary = screen.getByText(/^(History|Histórico)$/i);
  const history = summary.closest('details')!;

  expect(history.open).toBe(false);
  await user.click(summary);
  expect(history.open).toBe(true);
  expect(history).toHaveTextContent('Ana Silva');
  await user.click(summary);
  expect(history.open).toBe(false);
});

it('keeps the list open for successive name and checkbox clicks and closes on Escape or outside click', async () => {
  const user = userEvent.setup();
  const changed = await renderTicket('OPEN', true);
  const trigger = screen.getByText(
    /Select assignees|Selecione os responsáveis/i,
  );
  const menu = trigger.closest('details')!;
  await user.click(trigger);
  const name = await screen.findByText('Bia');
  const first = screen.getByRole('checkbox', { name: 'Bia' });
  const second = screen.getByRole('checkbox', { name: 'José' });
  await user.click(name);
  expect(menu.open).toBe(true);
  expect(first).toBeChecked();
  await user.click(second);
  expect(second).toBeChecked();
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(2));
  expect(menu.open).toBe(true);
  expect(first).toBeChecked();
  expect(second).toBeChecked();
  await user.click(name);
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(3));
  expect(first).not.toBeChecked();
  expect(second).toBeChecked();
  expect(menu.open).toBe(true);
  await user.keyboard('{Escape}');
  expect(menu.open).toBe(false);
  await user.click(trigger);
  expect(second).toBeChecked();
  await user.click(screen.getByText('HML 1215'));
  expect(menu.open).toBe(false);
});

it('discards pending selections and restores the server values after a revision conflict', async () => {
  const changed = await renderTicket('OPEN', true, true);
  fireEvent.click(
    screen.getByText(/Select assignees|Selecione os responsáveis/i),
  );
  fireEvent.click(await screen.findByText('Bia'));
  fireEvent.click(screen.getByText('José'));
  await screen.findByRole('alert');
  expect(changed).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('checkbox', { name: 'Bia' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'José' })).not.toBeChecked();
});

it('keeps multiple assignees and displays the current deadline after a conflict', async () => {
  await renderTicket('OPEN', true);
  fireEvent.click(
    screen.getByText(/Select assignees|Selecione os responsáveis/i),
  );
  await screen.findByText('Bia');
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  const date = screen.getByLabelText(/Vencimento|Due date/i);
  fireEvent.change(date, { target: { value: '2026-12-20' } });
  fireEvent.click(
    screen.getByRole('button', { name: /Salvar vencimento|Save due date/i }),
  );
  await screen.findByRole('alert');
  await waitFor(() => expect(date).toHaveValue('2026-12-21'));
});

it('starts work and keeps the remaining status actions available', async () => {
  const changed = await renderTicket('OPEN', true);
  const start = screen.getByRole('button', {
    name: /Start work|Iniciar atendimento/i,
  });
  fireEvent.click(start);
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
  expect(start).not.toBeInTheDocument();
  expect(
    screen.getByRole('option', { name: /resolve|resolvido/i }),
  ).toBeInTheDocument();
});

it('requires explicit confirmation before forwarding and hides team controls afterwards', async () => {
  const changed = await renderTicket('OPEN', true);
  const destination = screen
    .getByRole('option', { name: 'RH' })
    .closest('select')!;
  fireEvent.change(destination, { target: { value: 'hr' } });
  expect(changed).not.toHaveBeenCalled();
  fireEvent.submit(destination.closest('form')!);
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
  expect(destination).not.toBeInTheDocument();
});
