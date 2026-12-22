import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { of } from 'rxjs';

import { MemberAccessSection } from '@/settings/support-sectors/components/MemberAccessSection';

jest.mock('twenty-ui/components/feedback', () => ({
  useToast: () => ({ enqueueToast: jest.fn() }),
}));

it.each(['remove', 'carlos'])(
  'requires an explicit decision (%s) and reactivates without a transfer',
  async (choice) => {
    let active = true;
    const changes = jest.fn();
    const link = new ApolloLink(({ operationName, variables }) => {
      if (operationName === 'SupportMemberAccess') {
        return of({
          data: {
            supportMemberAccess: {
              active,
              name: 'Fernanda',
              sectorId: 'gti',
              pendingCount: active ? 1 : 0,
              candidates: [{ id: 'carlos', name: 'Carlos' }],
            },
          },
        });
      }
      changes(variables);
      active = variables.active;
      return of({ data: { setSupportMemberActive: true } });
    });
    const client = new ApolloClient({ cache: new InMemoryCache(), link });
    render(
      <ApolloProvider client={client}>
        <MemberAccessSection userId="fernanda" />
      </ApolloProvider>,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Desativar usuário' }),
    );
    const dialog = within(await screen.findByRole('dialog'));
    const confirm = dialog.getByRole('button', { name: 'Desativar' });
    fireEvent.click(confirm);
    expect(changes).not.toHaveBeenCalled();
    fireEvent.change(dialog.getByRole('combobox'), {
      target: { value: choice },
    });
    fireEvent.click(confirm);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Reativar usuário' }),
    );
    const next = within(await screen.findByRole('dialog'));
    expect(next.queryByRole('combobox')).toBeNull();
    fireEvent.click(next.getByRole('button', { name: 'Reativar' }));
    await screen.findByRole('button', { name: 'Desativar usuário' });
    expect(changes.mock.calls).toEqual([
      [
        {
          userId: 'fernanda',
          expectedSectorId: 'gti',
          expectedPendingCount: 1,
          active: false,
          transferTo: choice === 'remove' ? null : choice,
        },
      ],
      [
        {
          userId: 'fernanda',
          expectedSectorId: 'gti',
          expectedPendingCount: 0,
          active: true,
          transferTo: null,
        },
      ],
    ]);
  },
);
