import { MockedProvider } from '@apollo/client/testing/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type SupportTicketFormField } from 'twenty-shared/support-ticket-form';

import { OpenSupportTicketForm } from '@/support-ticket/components/OpenSupportTicketForm';
import { SUPPORT_TICKET_FORM } from '@/support-ticket/graphql/supportTickets';

const destinations = [
  { id: 'purchases', name: 'Compras' },
  { id: 'it', name: 'TI' },
  { id: 'other', name: 'Outro' },
];

const formMock = (sectorId: string, fields: SupportTicketFormField[]) => ({
  request: {
    query: SUPPORT_TICKET_FORM,
    variables: { sectorId, forEditing: false },
  },
  result: { data: { supportTicketForm: { sectorId, version: 1, fields } } },
  maxUsageCount: 2,
});

const renderForm = () => {
  render(
    <MockedProvider
      mocks={[
        formMock('purchases', [
          { id: 'code', label: 'Pedido', type: 'SHORT_TEXT', required: true },
          { id: 'file', label: 'Anexo', type: 'ATTACHMENTS', required: true },
        ]),
        formMock('it', [
          {
            id: 'code',
            label: 'Equipamento',
            type: 'SHORT_TEXT',
            required: false,
          },
        ]),
        formMock('other', []),
      ]}
    >
      <OpenSupportTicketForm
        headingId="title"
        destinations={destinations}
        onCreated={jest.fn()}
      />
    </MockedProvider>,
  );
};

const selectSector = (value: string) =>
  fireEvent.change(screen.getByRole('combobox'), { target: { value } });

it('requires a nonblank name and an email for external submissions', () => {
  render(
    <MockedProvider>
      <OpenSupportTicketForm
        headingId="title"
        publicWorkspaceId="workspace"
        destinations={destinations}
        onCreated={jest.fn()}
      />
    </MockedProvider>,
  );
  const name = screen.getByLabelText(/Full name|Nome completo/i);
  expect(name).toBeRequired();
  fireEvent.change(name, { target: { value: '   ' } });
  expect(name).toBeInvalid();
  fireEvent.change(name, { target: { value: 'Mariana Souza' } });
  expect(name).toBeValid();
  expect(screen.getByLabelText(/E-?mail/i)).toBeRequired();
});

it('keeps common fields and clears sector answers and files on change', async () => {
  renderForm();
  expect(screen.queryByLabelText(/Full name|Nome completo/i)).toBeNull();
  const subject = screen.getByLabelText(/Subject/);
  const description = screen.getByLabelText(/Description/);
  fireEvent.change(subject, { target: { value: 'Entrega' } });
  fireEvent.change(description, { target: { value: 'Detalhes' } });
  selectSector('purchases');
  const order = await screen.findByLabelText(/Pedido/);
  expect(order).toBeRequired();
  fireEvent.change(order, { target: { value: '1234' } });
  const attachment = screen.getByLabelText(/Anexo/);
  expect(attachment).toBeRequired();
  fireEvent.drop(attachment, {
    dataTransfer: { files: [new File(['abc'], 'pedido.txt')] },
  });
  expect(screen.getByText('pedido.txt')).toBeInTheDocument();
  expect(attachment).not.toBeRequired();

  selectSector('it');
  const equipment = await screen.findByLabelText(/Equipamento/);
  expect(equipment).toHaveValue('');
  expect(equipment).not.toBeRequired();
  expect(screen.queryByLabelText(/Pedido/)).not.toBeInTheDocument();
  expect(screen.queryByText('pedido.txt')).not.toBeInTheDocument();
  expect(subject).toHaveValue('Entrega');
  expect(description).toHaveValue('Detalhes');

  selectSector('purchases');
  expect(await screen.findByLabelText(/Pedido/)).toHaveValue('');
  expect(screen.getByLabelText(/Anexo/)).toBeRequired();
});

it('enables submission after loading a sector with no custom fields', async () => {
  renderForm();
  const submit = screen.getByRole('button', { name: 'Open ticket' });
  expect(submit).toBeDisabled();
  selectSector('other');
  await waitFor(() => expect(submit).toBeEnabled());
});
