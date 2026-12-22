import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { of, throwError } from 'rxjs';

import { SettingsSupportSectorsTab } from '~/pages/settings/members/tabs/SettingsSupportSectorsTab';

jest.mock(
  '@/settings/support-sectors/components/SupportSectorCrmAccessDrawer',
  () => ({
    SupportSectorCrmAccessDrawer: () => null,
  }),
);
jest.mock('@/ui/input/components/SettingsTextInput', () => ({
  SettingsTextInput: () => null,
}));
jest.mock('twenty-ui/components/feedback', () => ({
  useToast: () => ({ enqueueToast: jest.fn() }),
}));

const renderSectors = (blocked = false) => {
  const sector = {
    __typename: 'SupportSector',
    id: 'sector',
    name: 'Atendimento',
    isActive: true,
    acceptsExternalRequests: true,
  };
  const mutations = jest.fn();
  const link = new ApolloLink(({ operationName, variables }) => {
    if (operationName === 'GetSupportSectorsPage') {
      const items =
        variables.isActive === undefined ||
        variables.isActive === sector.isActive
          ? [{ ...sector }]
          : [];
      return of({
        data: { supportSectorsPage: { items, totalCount: items.length } },
      });
    }
    mutations(operationName, variables);
    if (blocked) return throwError(() => new Error('Pending tickets'));
    sector.isActive = operationName === 'ReactivateSupportSector';
    return of({ data: { sector: { ...sector } } });
  });
  const client = new ApolloClient({ cache: new InMemoryCache(), link });
  render(
    <ApolloProvider client={client}>
      <SettingsSupportSectorsTab />
    </ApolloProvider>,
  );
  return mutations;
};

const openDialog = async (action: string) => {
  fireEvent.click(
    await screen.findByRole('button', { name: action + ' setor Atendimento' }),
  );
  return within(await screen.findByRole('dialog'));
};

it('preserves the sector and its intake preference through cancellation, deactivation and reactivation', async () => {
  const mutations = renderSectors();
  const first = await openDialog('Desativar');
  fireEvent.click(first.getByRole('button', { name: /Cancelar|Cancel/ }));
  expect(mutations).not.toHaveBeenCalled();
  const second = await openDialog('Desativar');
  fireEvent.click(second.getByRole('button', { name: 'Desativar' }));
  await screen.findByRole('button', { name: 'Reativar setor Atendimento' });
  expect(screen.getByRole('switch')).toHaveAttribute('aria-disabled', 'true');
  const third = await openDialog('Reativar');
  expect(third.getByText(/internos e externos/)).toBeInTheDocument();
  fireEvent.click(third.getByRole('button', { name: 'Reativar' }));
  await screen.findByRole('button', { name: 'Desativar setor Atendimento' });
  expect(screen.getByRole('switch')).toBeChecked();
  expect(screen.getByRole('switch')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(mutations.mock.calls).toEqual([
    ['DeactivateSupportSector', { sectorId: 'sector' }],
    ['ReactivateSupportSector', { sectorId: 'sector' }],
  ]);
});

it('keeps the dialog open and explains pending tickets and invitations', async () => {
  renderSectors(true);
  const dialog = await openDialog('Desativar');
  fireEvent.click(dialog.getByRole('button', { name: 'Desativar' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    /chamados não fechados ou convites ativos/,
  );
});
