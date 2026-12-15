import { MockedProvider } from '@apollo/client/testing/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SupportTicketFormEditor } from '@/support-ticket/components/SupportTicketFormEditor';
import {
  SUPPORT_TICKET_FORM,
  SAVE_SUPPORT_TICKET_FORM,
} from '@/support-ticket/graphql/supportTickets';

const sectorId = '443bf184-83cb-489a-a728-eca21cc47898';
const first = {
  id: 'e04c8162-f4b1-4534-b43b-822ab77deb52',
  label: 'Pedido',
  type: 'SHORT_TEXT',
  required: true,
};
const second = {
  id: '093b5698-ea2f-44c9-a9a2-9bf2540a7b92',
  label: 'Unidade',
  type: 'SHORT_TEXT',
  required: false,
};
const form = { sectorId, version: 1, fields: [first, second] };
const edited = { ...form, fields: [first, { ...second, label: 'Filial' }] };

const openEditor = async () => {
  render(
    <MockedProvider
      mocks={[
        {
          request: {
            query: SUPPORT_TICKET_FORM,
            variables: { sectorId, forEditing: true },
          },
          result: { data: { supportTicketForm: form } },
        },
        {
          request: { query: SAVE_SUPPORT_TICKET_FORM, variables: edited },
          result: {
            data: { saveSupportTicketForm: { ...edited, version: 2 } },
          },
        },
      ]}
    >
      <SupportTicketFormEditor
        sectorId={sectorId}
        sectorName="Compras"
        controls={null}
      />
    </MockedProvider>,
  );
  return screen.findByLabelText('Field name');
};

it('keeps preview answers out of the versioned form update', async () => {
  await openEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Unidade' }));
  fireEvent.change(screen.getByLabelText('Field name'), {
    target: { value: 'Filial' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  fireEvent.change(screen.getByLabelText('Filial'), {
    target: { value: 'Teste' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save form' }));
  expect(await screen.findByText('Form saved.')).toBeInTheDocument();
});

it('returns to an invalid field even after another field is selected', async () => {
  await openEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
  fireEvent.click(
    within(screen.getByLabelText('Form fields')).getByText('Pedido'),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save form' }));
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByLabelText('Field name')).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Remove field' }));
  expect(screen.getByLabelText('Field name')).toHaveValue('Unidade');
});

it('retains options across selection types and prevents removing the final option', async () => {
  await openEditor();
  const type = screen.getByLabelText('Field type');
  fireEvent.change(type, { target: { value: 'SINGLE_SELECT' } });
  fireEvent.change(screen.getByLabelText('Option 1'), {
    target: { value: 'Entrega' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add option' }));
  fireEvent.change(screen.getByLabelText('Option 2'), {
    target: { value: 'Troca' },
  });
  fireEvent.change(type, { target: { value: 'MULTI_SELECT' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove option 1' }));
  expect(screen.getByLabelText('Option 1')).toHaveValue('Troca');
  expect(
    screen.getByRole('button', { name: 'Remove option 1' }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  expect(screen.getByRole('checkbox', { name: 'Troca' })).toBeEnabled();
});
