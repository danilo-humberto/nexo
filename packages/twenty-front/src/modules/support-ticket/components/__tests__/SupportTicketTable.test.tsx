import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { ViewType } from '@/views/types/ViewType';
import { SupportTicketTable } from '../SupportTicketTable';

const Location = () => <output>{useLocation().pathname}</output>;

it.each([
  { route: AppPath.SupportTicketQueue, url: '/chamados' },
  { route: AppPath.MySupportTickets, url: '/meus-chamados' },
])(
  'keeps $url when opening a subject and collapses deadlines independently',
  ({ route, url }) => {
    const open = jest.fn();
    const ticket = {
      id: '11111111-1111-4111-8111-111111111111',
      subject: 'Contrato',
      sectorId: 'it',
      requesterUserId: null,
      requesterName: null,
      assigneeNames: [],
      createdAt: '2026-12-10T12:00:00Z',
      updatedAt: '2026-12-10T12:00:00Z',
      status: 'OPEN' as const,
      dueDate: '2026-12-15',
    };
    const table = (grouped: boolean) => (
      <MemoryRouter initialEntries={[url]}>
        <Location />
        <SupportTicketTable
          label="Fila"
          viewType={ViewType.TABLE}
          route={route}
          destinations={[]}
          tickets={[
            ticket,
            {
              ...ticket,
              id: '22222222-2222-4222-8222-222222222222',
              subject: 'Monitor',
              dueDate: null,
            },
          ]}
          columns={{ sector: true, status: true }}
          queue={{ today: '2026-12-16', grouped, open }}
        />
      </MemoryRouter>
    );
    const { rerender } = render(table(false));
    expect(screen.queryAllByRole('button', { expanded: true })).toHaveLength(0);
    const subject = screen.getByRole('link', { name: /Contrato/ });
    expect(subject).toHaveAttribute('href', url + '/' + ticket.id);
    fireEvent.click(subject);
    expect(open).toHaveBeenCalledWith(ticket.id, subject);
    expect(screen.getByText(url)).toBeInTheDocument();
    rerender(table(true));
    const groups = screen.getAllByRole('button', { expanded: true });
    expect(groups).toHaveLength(2);
    fireEvent.click(groups[0]);
    expect(screen.queryByRole('link', { name: /Contrato/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Monitor/ })).toBeInTheDocument();
    fireEvent.click(groups[0]);
    expect(screen.getByRole('link', { name: /Contrato/ })).toBeInTheDocument();
  },
);
