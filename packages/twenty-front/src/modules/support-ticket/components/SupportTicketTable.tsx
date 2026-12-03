import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { Link } from 'react-router-dom';
import { type AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconAlignLeft, IconCircleDot, IconInbox } from 'twenty-ui/icon';
import { Tag } from 'twenty-ui/primitives/data-display';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import {
  type SupportTicket,
  type SupportTicketDestination,
} from '@/support-ticket/graphql/supportTickets';
import {
  SUPPORT_TICKET_STATUS_COLORS,
  useSupportTicketStatusLabels,
} from '@/support-ticket/hooks/useSupportTicketStatusLabels';
import { ViewType } from '@/views/types/ViewType';
import { useSupportTicketMetadata } from '@/support-ticket/hooks/useSupportTicketMetadata';

const StyledTableRegion = styled.div`
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto;

  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
    outline-offset: -1px;
  }
`;

const StyledTable = styled.table<{ minWidth: string }>`
  border-collapse: separate;
  border-spacing: 0;
  min-width: ${({ minWidth }) => minWidth};
  table-layout: fixed;
  width: 100%;

  th,
  td {
    border-block-end: 1px solid ${themeCssVariables.border.color.light};
    border-inline-end: 1px solid ${themeCssVariables.border.color.light};
    box-sizing: border-box;
    height: ${themeCssVariables.spacing[8]};
    padding: 0 ${themeCssVariables.spacing[2]};
    text-align: start;
  }

  tr > :last-child {
    border-inline-end: 0;
  }

  thead {
    background: ${themeCssVariables.background.primary};
    color: ${themeCssVariables.font.color.tertiary};
    inset-block-start: 0;
    position: sticky;
    z-index: 2;
  }

  thead th {
    font-weight: ${themeCssVariables.font.weight.medium};
  }

  tr > th:first-child {
    background: ${themeCssVariables.background.primary};
    inset-inline-start: 0;
    position: sticky;
    width: clamp(9rem, 38vw, 25rem);
    z-index: 1;
  }

  tbody tr:hover > *,
  tbody tr:focus-within > * {
    background: ${themeCssVariables.background.secondary};
  }
`;

const StyledColumnLabel = styled.span`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  white-space: nowrap;
`;

const StyledSubjectLink = styled(Link)`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  font-weight: ${themeCssVariables.font.weight.medium};
  min-height: ${themeCssVariables.spacing[7]};
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
  }
`;

const StyledTicketList = styled.ul`
  list-style: none;
  margin: 0;
  max-width: 64rem;
  padding: 0 ${themeCssVariables.spacing[2]};
`;

const StyledListLink = styled(StyledSubjectLink)`
  align-items: baseline;
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[3]};
  padding: ${themeCssVariables.spacing[2]};
  width: 100%;

  &:hover {
    background: ${themeCssVariables.background.secondary};
    text-decoration: none;
  }
`;

const StyledListSubject = styled.span`
  flex: 1 0 100%;
  min-width: 0;
  overflow-wrap: anywhere;
`;

const StyledListSector = styled.span`
  color: ${themeCssVariables.font.color.secondary};
  font-weight: ${themeCssVariables.font.weight.regular};
  min-width: 0;
  overflow-wrap: anywhere;
`;

export type SupportTicketColumns = {
  sector: boolean;
  status: boolean;
};

type SupportTicketTableProps = {
  label: string;
  route: AppPath.MySupportTickets | AppPath.SupportTicketQueue;
  tickets: SupportTicket[];
  destinations: SupportTicketDestination[];
  columns: SupportTicketColumns;
  viewType: ViewType.TABLE | ViewType.LIST;
};

export const SupportTicketTable = ({
  label,
  route,
  tickets,
  destinations,
  columns,
  viewType,
}: SupportTicketTableProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const statusLabels = useSupportTicketStatusLabels();
  const getMetadata = useSupportTicketMetadata();
  const sectorNames = new Map(destinations.map(({ id, name }) => [id, name]));
  const inactiveSectorLabel = t`Setor inativo`;

  if (viewType === ViewType.LIST) {
    return (
      <StyledTableRegion>
        <StyledTicketList aria-label={label} role="list">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <StyledListLink
                to={{
                  pathname: getAppPath(route, { ticketId: ticket.id }),
                  search: '?layout=list',
                }}
              >
                <StyledListSubject>{ticket.subject}</StyledListSubject>
                {getMetadata(ticket).map(({ label, value }) => (
                  <StyledListSector key={label}>
                    {label}: {value}
                  </StyledListSector>
                ))}
                {columns.sector && (
                  <StyledListSector>
                    {sectorNames.get(ticket.sectorId) ?? inactiveSectorLabel}
                  </StyledListSector>
                )}
                {columns.status && (
                  <Tag color={SUPPORT_TICKET_STATUS_COLORS[ticket.status]}>
                    {statusLabels[ticket.status]}
                  </Tag>
                )}
              </StyledListLink>
            </li>
          ))}
        </StyledTicketList>
      </StyledTableRegion>
    );
  }

  const tableHeaders = [
    { label: t`Assunto`, Icon: IconAlignLeft },
    ...(columns.sector ? [{ label: t`Setor`, Icon: IconInbox }] : []),
    ...(columns.status ? [{ label: t`Status`, Icon: IconCircleDot }] : []),
    ...[t`Aberto por`, t`Data de abertura`, t`Vencimento`, t`Responsável`].map(
      (label) => ({ label, Icon: IconAlignLeft }),
    ),
  ];
  const minWidth = `${26 + (tableHeaders.length - 1) * 16}rem`;

  return (
    <StyledTableRegion role="region" aria-label={label} tabIndex={0}>
      <StyledTable aria-label={label} minWidth={minWidth}>
        <thead>
          <tr>
            {tableHeaders.map(({ label, Icon }) => (
              <th key={label} scope="col">
                <StyledColumnLabel>
                  <Icon aria-hidden="true" size={theme.icon.size.md} />
                  {label}
                </StyledColumnLabel>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <th scope="row">
                <StyledSubjectLink
                  to={getAppPath(route, { ticketId: ticket.id })}
                >
                  <OverflowingTextWithTooltip text={ticket.subject} />
                </StyledSubjectLink>
              </th>
              {columns.sector && (
                <td>
                  <OverflowingTextWithTooltip
                    text={
                      sectorNames.get(ticket.sectorId) ?? inactiveSectorLabel
                    }
                  />
                </td>
              )}
              {columns.status && (
                <td>
                  <Tag color={SUPPORT_TICKET_STATUS_COLORS[ticket.status]}>
                    {statusLabels[ticket.status]}
                  </Tag>
                </td>
              )}
              {getMetadata(ticket).map(({ label, value }) => (
                <td key={label}>
                  <OverflowingTextWithTooltip text={value} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </StyledTable>
    </StyledTableRegion>
  );
};
