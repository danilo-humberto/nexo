import { MockedProvider } from '@apollo/client/testing/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { type SupportTicket } from '@/support-ticket/graphql/supportTickets';
import { SupportTicketBoard } from '../SupportTicketBoard';

const ticket: SupportTicket = {
  id: '12345678-1234-4123-8123-123456789abc',
  sectorId: 'it',
  status: 'OPEN',
  subject: 'Contrato',
  requesterUserId: 'me',
  requesterName: 'Ana Lima',
  assigneeNames: ['Eva Souza'],
  dueDate: '2026-12-16',
  createdAt: '2026-12-15T15:30:00Z',
  updatedAt: '2026-12-15T15:30:00Z',
};
const Path = () => <output>{useLocation().pathname}</output>;

it.each([
  { route: AppPath.MySupportTickets, url: '/meus-chamados' },
  { route: AppPath.SupportTicketQueue, url: '/chamados' },
])(
  'opens the selected card in place and toggles columns on $url',
  ({ route, url }) => {
    const onOpen = jest.fn();
    const onToggleStatus = jest.fn();
    const view = (collapsed: boolean) => (
      <MemoryRouter initialEntries={[url + '?layout=kanban']}>
        <Path />
        <MockedProvider>
          <SupportTicketBoard
            label="Kanban"
            route={route}
            tickets={[ticket]}
            destinations={[{ id: 'it', name: 'GTI' }]}
            showSector
            access={{ isAdmin: false, userId: 'me', sectorId: null }}
            refreshTickets={jest.fn()}
            selected={ticket.id}
            today="2026-12-16"
            onOpen={onOpen}
            collapsedStatuses={collapsed ? ['OPEN'] : []}
            onToggleStatus={onToggleStatus}
            onMoved={jest.fn()}
          />
        </MockedProvider>
      </MemoryRouter>
    );
    const { rerender } = render(view(false));
    const link = screen.getByRole('link', { name: /Contrato/ });
    expect(link).toHaveAttribute(
      'href',
      url + '/' + ticket.id + '?layout=kanban',
    );
    expect(link).toHaveAttribute('aria-current', 'true');
    expect(link).toHaveTextContent('Eva Souza');
    expect(link).toHaveTextContent('GTI');
    if (route === AppPath.MySupportTickets)
      expect(link).not.toHaveTextContent('Ana Lima');
    else expect(link).toHaveTextContent('Ana Lima');
    fireEvent.click(link);
    expect(onOpen).toHaveBeenCalledWith(ticket.id, link);
    expect(screen.getByText(url)).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: /\(1\)/ }));
    expect(onToggleStatus).toHaveBeenCalledWith('OPEN');
    rerender(view(true));
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button', { expanded: false })).toHaveTextContent(
      '1',
    );
    rerender(view(false));
    expect(screen.getByRole('link')).toBeInTheDocument();
  },
);
