import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useState } from 'react';
import { getTicketGroup } from '@/support-ticket/utils/getTicketGroup';
import { Link } from 'react-router-dom';
import { type AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import {
  IconCalendar,
  IconClock,
  IconUser,
  IconUsers,
  IconUserPlus,
  IconChevronDown,
  IconChevronRight,
  IconAlignLeft,
  IconCircleDot,
  IconInbox,
} from 'twenty-ui/icon';
import { Avatar, Tag } from 'twenty-ui/primitives/data-display';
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

  &[data-queue='true'] {
    th,
    td {
      padding-inline: 12px;
      height: 48px;
    }
    thead th {
      height: 38px;
    }
    tr > th:first-child {
      width: auto;
    }
    tbody tr {
      cursor: pointer;
    }
    tbody tr[data-selected='true'] > * {
      background: ${themeCssVariables.color.blue3};
    }
    tbody tr[data-selected='true'] > th {
      box-shadow: inset 3px 0 ${themeCssVariables.color.blue};
    }
    tbody th[scope='rowgroup'] {
      height: 38px;
      background: ${themeCssVariables.background.secondary};
      padding: 0;
      position: static;
      width: auto;
    }
    [data-tone='late'] {
      color: ${themeCssVariables.color.red11};
    }
    [data-tone='today'] {
      color: ${themeCssVariables.color.orange11};
    }
    [data-tone='resolved'] {
      color: ${themeCssVariables.color.green11};
    }
    [data-tone='none'],
    small {
      color: ${themeCssVariables.font.color.tertiary};
    }
    a {
      gap: 10px;
    }
    a small {
      font-weight: 400;
      font-variant-numeric: tabular-nums;
    }
    span > svg {
      flex: none;
    }
  }
  tbody tr:hover > *,
  tbody tr:focus-within > * {
    background: ${themeCssVariables.background.secondary};
  }
`;

const StyledGroupButton = styled.button`
  align-items: center;
  display: flex;
  gap: 8px;
  background: none;
  border: 0;
  cursor: pointer;
  color: inherit;
  font: inherit;
  font-weight: 500;
  position: sticky;
  left: 8px;
  height: 38px;
  small {
    background: ${themeCssVariables.background.transparent.medium};
    padding: 2px 6px;
    border-radius: 5px;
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
  queue?: {
    today: string;
    grouped: boolean;
    selected?: string;
    open: (id: string, link: HTMLAnchorElement | null) => void;
  };
  label: string;
  route: AppPath.MySupportTickets | AppPath.SupportTicketQueue;
  tickets: SupportTicket[];
  destinations: SupportTicketDestination[];
  columns: SupportTicketColumns;
  viewType: ViewType.TABLE | ViewType.LIST;
};

export const SupportTicketTable = ({
  queue,
  label,
  route,
  tickets,
  destinations,
  columns,
  viewType,
}: SupportTicketTableProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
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
    ...(queue
      ? [
          { label: t`Responsáveis`, Icon: IconUsers },
          { label: t`Vencimento`, Icon: IconClock },
          { label: t`Aberto por`, Icon: IconUser },
          { label: t`Data de abertura`, Icon: IconCalendar },
        ]
      : [
          t`Aberto por`,
          t`Data de abertura`,
          t`Vencimento`,
          t`Responsáveis`,
        ].map((label) => ({ label, Icon: IconAlignLeft }))),
  ];
  const groups = queue?.grouped
    ? (
        [
          ['late', t`Em atraso`],
          ['today', t`Vencem hoje`],
          ['future', t`Próximos dias`],
          ['none', t`Sem vencimento`],
          ['resolved', t`Resolvidos`],
        ] as const
      )
        .map(([key, title]) => ({
          key,
          title,
          items: tickets.filter(
            (ticket) => getTicketGroup(ticket, queue.today) === key,
          ),
        }))
        .filter((group) => group.items.length)
    : [{ key: 'all', title: '', items: tickets }];
  const minWidth = queue
    ? `${930 + (columns.status ? 197 : 0) + (columns.sector ? 120 : 0)}px`
    : `${26 + (tableHeaders.length - 1) * 16}rem`;

  return (
    <StyledTableRegion role="region" aria-label={label} tabIndex={0}>
      <StyledTable data-queue={!!queue} aria-label={label} minWidth={minWidth}>
        {queue && (
          <colgroup>
            <col />
            {columns.sector && <col style={{ width: '11%' }} />}
            {columns.status && <col style={{ width: 202 }} />}
            <col style={{ width: 158 }} />
            <col style={{ width: 147 }} />
            <col style={{ width: 157 }} />
            <col style={{ width: 164 }} />
          </colgroup>
        )}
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
        {groups.map(({ key, title, items }) => (
          <tbody key={key}>
            {title && (
              <tr>
                <th scope="rowgroup" colSpan={tableHeaders.length}>
                  <StyledGroupButton
                    type="button"
                    data-tone={key}
                    aria-expanded={!collapsed.has(key)}
                    onClick={() =>
                      setCollapsed((previous) => {
                        const next = new Set(previous);
                        if (next.has(key)) next.delete(key);
                        else next.add(key);
                        return next;
                      })
                    }
                  >
                    {collapsed.has(key) ? (
                      <IconChevronRight size={16} />
                    ) : (
                      <IconChevronDown size={16} />
                    )}
                    {title}
                    <small>{items.length}</small>
                  </StyledGroupButton>
                </th>
              </tr>
            )}
            {!collapsed.has(key) &&
              items.map((ticket) => {
                const [requester, opened, due, responsible] =
                  getMetadata(ticket);
                const tone = queue
                  ? getTicketGroup(ticket, queue.today)
                  : undefined;
                return (
                  <tr
                    key={ticket.id}
                    data-selected={queue?.selected === ticket.id}
                    onClickCapture={
                      queue
                        ? (event) => {
                            if (
                              event.ctrlKey ||
                              event.metaKey ||
                              event.shiftKey ||
                              event.altKey
                            )
                              return;
                            event.preventDefault();
                            queue.open(
                              ticket.id,
                              event.currentTarget.querySelector('a'),
                            );
                          }
                        : undefined
                    }
                  >
                    <th scope="row">
                      <StyledSubjectLink
                        aria-current={
                          queue?.selected === ticket.id ? 'true' : undefined
                        }
                        to={getAppPath(route, { ticketId: ticket.id })}
                      >
                        {queue && <small>#{ticket.id.slice(0, 6)}</small>}
                        <OverflowingTextWithTooltip text={ticket.subject} />
                      </StyledSubjectLink>
                    </th>
                    {columns.sector && (
                      <td>
                        <OverflowingTextWithTooltip
                          text={
                            sectorNames.get(ticket.sectorId) ??
                            inactiveSectorLabel
                          }
                        />
                      </td>
                    )}
                    {columns.status && (
                      <td>
                        <Tag
                          color={SUPPORT_TICKET_STATUS_COLORS[ticket.status]}
                        >
                          {statusLabels[ticket.status]}
                        </Tag>
                      </td>
                    )}
                    {queue ? (
                      <>
                        <td>
                          <StyledColumnLabel
                            data-tone={
                              ticket.assigneeNames.length ? undefined : 'none'
                            }
                          >
                            {ticket.assigneeNames.length ? (
                              <Avatar
                                name={
                                  ticket.assigneeNames[0] || responsible.value
                                }
                                size="md"
                              />
                            ) : (
                              <IconUserPlus size={16} />
                            )}
                            <OverflowingTextWithTooltip
                              text={responsible.value}
                            />
                          </StyledColumnLabel>
                        </td>
                        <td>
                          <StyledColumnLabel data-tone={tone}>
                            {ticket.dueDate && tone !== 'resolved' && (
                              <IconClock size={15} />
                            )}
                            {due.value}
                          </StyledColumnLabel>
                        </td>
                        <td>
                          <OverflowingTextWithTooltip text={requester.value} />
                        </td>
                        <td>{opened.value}</td>
                      </>
                    ) : (
                      [requester, opened, due, responsible].map(
                        ({ label, value }) => (
                          <td key={label}>
                            <OverflowingTextWithTooltip text={value} />
                          </td>
                        ),
                      )
                    )}
                  </tr>
                );
              })}
          </tbody>
        ))}
      </StyledTable>
    </StyledTableRegion>
  );
};
