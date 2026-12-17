import { useMutation } from '@apollo/client/react';
import { pointerIntersection } from '@dnd-kit/collision';
import { Accessibility, defaultPreset } from '@dnd-kit/dom';
import {
  DragDropProvider,
  DragOverlay,
  useDraggable,
  useDroppable,
} from '@dnd-kit/react';
import { useLingui } from '@lingui/react/macro';
import { useSupportTicketMetadata } from '@/support-ticket/hooks/useSupportTicketMetadata';
import { styled } from '@linaria/react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconGripVertical,
  IconChevronRight,
  IconChevronLeft,
  IconUser,
  IconInbox,
  IconClock,
  IconCalendar,
  IconUserPlus,
} from 'twenty-ui/icon';
import { getTicketGroup } from '@/support-ticket/utils/getTicketGroup';
import { Avatar, Tag } from 'twenty-ui/primitives/data-display';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordCard } from '@/object-record/record-card/components/RecordCard';
import {
  type SupportTicket,
  type SupportTicketAccess,
  type SupportTicketDetail,
  type SupportTicketDestination,
  type SupportTicketStatus,
  TRANSITION_SUPPORT_TICKET,
} from '@/support-ticket/graphql/supportTickets';
import {
  SUPPORT_TICKET_STATUS_COLORS,
  useSupportTicketStatusLabels,
} from '@/support-ticket/hooks/useSupportTicketStatusLabels';
import { getSupportTicketMoves } from '@/support-ticket/utils/getSupportTicketMoves';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { DND_KIT_POINTER_SENSOR_OPTIONS } from '@/ui/utilities/drag-and-drop/constants/DndKitPointerSensorOptions';
import { PointerSensorWithSourceGuard } from '@/ui/utilities/drag-and-drop/sensors/PointerSensorWithSourceGuard';

const StyledBoard = styled.div`
  display: flex;
  flex: 1;
  gap: ${themeCssVariables.spacing[3]};
  padding-block-end: 12px;
  min-height: 0;
  min-width: 0;
  overflow: auto;
  padding-inline: ${themeCssVariables.spacing[3]};

  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
    outline-offset: -1px;
  }
`;

const StyledColumn = styled.section`
  flex: 1 0 min(264px, 78vw);
  overflow-y: auto;
  scrollbar-width: thin;
  min-width: 0;
  &[data-collapsed='true'] {
    flex: 0 0 44px;
    margin-top: 10px;
    background: ${themeCssVariables.background.secondary};
    border-radius: 7px;
    border: 1px solid ${themeCssVariables.border.color.medium};
  }
  &[data-collapsed='true'] h2 {
    background: transparent;
  }
  &[data-collapsed='true'] button {
    flex-direction: column;
    padding: 12px 0;
    gap: 12px;
  }
  &[data-collapsed='true'] button > span:first-of-type {
    writing-mode: vertical-rl;
    display: flex;
    align-items: center;
    gap: 7px;
    font-weight: 500;
    &::before {
      content: '';
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: ${themeCssVariables.font.color.tertiary};
    }
    &[data-status='OPEN']::before {
      background: ${themeCssVariables.color.blue};
    }
    &[data-status='IN_PROGRESS']::before {
      background: ${themeCssVariables.color.purple};
    }
    &[data-status='WAITING_FOR_REQUESTER']::before {
      background: ${themeCssVariables.color.orange};
    }
    &[data-status='RESOLVED']::before {
      background: ${themeCssVariables.color.green};
    }
    white-space: nowrap;
  }

  &[data-drop-available='true'] {
    background: ${themeCssVariables.background.secondary};
  }

  &[data-drop-target='true'] {
    outline: 1px solid ${themeCssVariables.color.blue};
    outline-offset: -1px;
  }
`;

const StyledColumnHeading = styled.h2`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  display: flex;
  font: inherit;
  gap: ${themeCssVariables.spacing[2]};
  inset-block-start: 0;
  margin: 0;
  min-height: 52px;
  position: sticky;
  z-index: 1;
`;

const StyledToggle = styled.button`
  background: none;
  border: 0;
  border-radius: 5px;
  display: flex;
  gap: 8px;
  font: inherit;
  color: ${themeCssVariables.font.color.secondary};
  cursor: pointer;
  align-items: center;
  width: 100%;
  padding: 6px 0;
  &:hover {
    background: ${themeCssVariables.background.transparent.light};
  }
  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
  }
  svg:last-child {
    margin-inline-start: auto;
  }
`;
const StyledCount = styled.span`
  font-size: 12px;
  padding: 2px 5px;
  border-radius: 4px;
  background: ${themeCssVariables.background.transparent.light};
  color: ${themeCssVariables.font.color.tertiary};
`;

const StyledCards = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${themeCssVariables.spacing[2]};
  list-style: none;
  margin: 0;
  padding: ${themeCssVariables.spacing[1]} 1px ${themeCssVariables.spacing[3]};
`;

const StyledCard = styled(RecordCard)`
  position: relative;
  border-radius: 8px;
  align-items: start;
  box-sizing: border-box;
  display: flex;

  &[data-dragging='true'] {
    opacity: 0.35;
  }
`;

const StyledCardLink = styled(Link)`
  border-radius: ${themeCssVariables.border.radius.sm};
  color: inherit;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  flex: 1;
  font-weight: ${themeCssVariables.font.weight.medium};
  min-width: 0;
  overflow-wrap: anywhere;
  padding: 14px;
  gap: 10px;
  text-decoration: none;
  > strong {
    font-size: 14px;
    line-height: 1.45;
    font-weight: ${themeCssVariables.font.weight.medium};
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  > span:first-child {
    padding-inline-end: 20px;
  }
  > span:last-child {
    border-top: 1px solid ${themeCssVariables.border.color.medium};
    padding-top: 10px;
    margin-top: 2px;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }

  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
  }
`;

const StyledMeta = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  line-height: 17px;
  svg,
  small {
    flex: none;
  }
  small {
    color: ${themeCssVariables.font.color.tertiary};
    font-size: 12px;
  }
  > span {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  > span:last-child {
    white-space: nowrap;
  }
  [data-tone='late'] {
    color: ${themeCssVariables.color.red11};
  }
  [data-tone='today'] {
    color: ${themeCssVariables.color.orange11};
  }
  [data-tone='none'] {
    color: ${themeCssVariables.font.color.tertiary};
  }
  em {
    font-style: normal;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }

  color: ${themeCssVariables.font.color.secondary};
  font-weight: ${themeCssVariables.font.weight.regular};
`;

const StyledMoveButton = styled.button`
  position: absolute;
  top: 5px;
  inset-inline-end: 4px;
  align-items: center;
  background: transparent;
  border: 0;
  border-radius: ${themeCssVariables.border.radius.sm};
  color: ${themeCssVariables.font.color.secondary};
  cursor: grab;
  display: grid;
  flex-shrink: 0;
  height: ${themeCssVariables.spacing[6]};
  margin: ${themeCssVariables.spacing[1]};
  padding: 0;
  place-items: center;
  touch-action: none;
  user-select: none;
  width: ${themeCssVariables.spacing[6]};

  &:active {
    cursor: grabbing;
  }

  &:hover,
  &[aria-expanded='true'] {
    background: ${themeCssVariables.background.tertiary};
  }

  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
  }

  &:disabled {
    cursor: default;
  }
`;

const StyledDragPreview = styled(RecordCard)`
  box-sizing: border-box;
  font-weight: ${themeCssVariables.font.weight.medium};
  overflow-wrap: anywhere;
  padding: ${themeCssVariables.spacing[2]};
`;

const StyledBoardMessage = styled.div`
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[3]};
`;

const BOARD_SENSORS = [
  PointerSensorWithSourceGuard.configure(DND_KIT_POINTER_SENSOR_OPTIONS),
];
// The handle opens the move menu with the keyboard instead of starting a keyboard drag.
const BOARD_PLUGINS = defaultPreset.plugins.filter(
  (plugin) => plugin !== Accessibility,
);

type SupportTicketBoardColumnProps = {
  status: SupportTicketStatus;
  headingId: string;
  collapsed: boolean;
  canDrop: boolean;
  children: ReactNode;
};

const SupportTicketBoardColumn = ({
  status,
  headingId,
  collapsed,
  canDrop,
  children,
}: SupportTicketBoardColumnProps) => {
  const { ref, isDropTarget } = useDroppable({
    id: status,
    disabled: !canDrop,
    collisionDetector: pointerIntersection,
  });

  return (
    <StyledColumn
      ref={ref}
      data-collapsed={collapsed}
      aria-labelledby={headingId}
      data-drop-available={canDrop || undefined}
      data-drop-target={(canDrop && isDropTarget) || undefined}
    >
      {children}
    </StyledColumn>
  );
};

type CardSelection = {
  today: string;
  selected?: string;
  onOpen: (id: string, link: HTMLAnchorElement) => void;
};
type SupportTicketBoardCardProps = CardSelection & {
  ticket: SupportTicket;
  route: AppPath.MySupportTickets | AppPath.SupportTicketQueue;
  access: SupportTicketAccess;
  sectorName?: string;
  isMoving: boolean;
  linkId: string;
  onMove: (ticket: SupportTicket, status: SupportTicketStatus) => void;
  statusLabels: Record<SupportTicketStatus, string>;
};

const SupportTicketBoardCard = ({
  today,
  selected,
  onOpen,
  ticket,
  route,
  access,
  sectorName,
  isMoving,
  linkId,
  onMove,
  statusLabels,
}: SupportTicketBoardCardProps) => {
  const { t } = useLingui();
  const dropdownId = useId();
  const getMetadata = useSupportTicketMetadata();
  const [requester, opened, due, responsible] = getMetadata(ticket);
  const mine = route === AppPath.MySupportTickets;
  const tone = getTicketGroup(ticket, today);
  const moves = getSupportTicketMoves(ticket, access);
  const moveLabel = t`Move to`;
  const { ref, handleRef, isDragging } = useDraggable({
    id: ticket.id,
    disabled: isMoving || moves.length === 0,
  });

  return (
    <li ref={ref}>
      <StyledCard
        data-active={selected === ticket.id}
        data-dragging={isDragging || undefined}
      >
        <StyledCardLink
          id={linkId}
          aria-current={selected === ticket.id ? 'true' : undefined}
          onClick={(event) => {
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            onOpen(ticket.id, event.currentTarget);
          }}
          to={{
            pathname: getAppPath(route, { ticketId: ticket.id }),
            search: '?layout=kanban',
          }}
        >
          <StyledMeta>
            <small>#{ticket.id.slice(0, 6)}</small>
            {sectorName && (
              <>
                <IconInbox size={14} />
                <em title={sectorName}>{sectorName}</em>
              </>
            )}
          </StyledMeta>
          <strong title={ticket.subject}>{ticket.subject}</strong>
          <StyledMeta>
            {mine ? <IconCalendar size={15} /> : <IconUser size={15} />}
            {mine ? (
              <em>
                {t`Aberto em`} {opened.value}
              </em>
            ) : (
              <em title={requester.value}>{requester.value}</em>
            )}
          </StyledMeta>
          <StyledMeta>
            <span title={responsible.value}>
              {ticket.assigneeNames.length ? (
                <Avatar
                  name={ticket.assigneeNames[0] || responsible.value}
                  size="md"
                />
              ) : (
                <IconUserPlus size={16} />
              )}
              <em>{responsible.value}</em>
            </span>
            <span
              data-tone={ticket.dueDate ? tone : 'none'}
              title={due.label + ': ' + due.value}
            >
              {ticket.dueDate && <IconClock size={14} />}
              {tone === 'today' ? t`Today` : due.value}
            </span>
          </StyledMeta>
        </StyledCardLink>
        {moves.length > 0 && (
          <DropdownRoot dropdownId={dropdownId} type="menu">
            <Dropdown.Trigger
              render={
                <StyledMoveButton
                  ref={handleRef}
                  type="button"
                  disabled={isMoving}
                  aria-label={`${moveLabel}: ${ticket.subject}`}
                  title={moveLabel}
                >
                  <IconGripVertical aria-hidden="true" size={16} />
                </StyledMoveButton>
              }
            />
            <DropdownContent aria-label={moveLabel} align="end" width={220}>
              <Dropdown.Section>
                {moves.map(({ status }) => (
                  <Dropdown.ActionItem
                    key={status}
                    onClick={() => onMove(ticket, status)}
                  >
                    {statusLabels[status]}
                  </Dropdown.ActionItem>
                ))}
              </Dropdown.Section>
            </DropdownContent>
          </DropdownRoot>
        )}
      </StyledCard>
    </li>
  );
};

type SupportTicketBoardProps = CardSelection & {
  collapsedStatuses: SupportTicketStatus[];
  onToggleStatus: (status: SupportTicketStatus) => void;
  onMoved: (detail: SupportTicketDetail) => void;
  label: string;
  route: AppPath.MySupportTickets | AppPath.SupportTicketQueue;
  tickets: SupportTicket[];
  destinations: SupportTicketDestination[];
  showSector: boolean;
  access: SupportTicketAccess;
  refreshTickets: () => Promise<unknown>;
};

export const SupportTicketBoard = ({
  today,
  selected,
  onOpen,
  collapsedStatuses,
  onToggleStatus,
  onMoved,
  label,
  route,
  tickets,
  destinations,
  showSector,
  access,
  refreshTickets,
}: SupportTicketBoardProps) => {
  const { t } = useLingui();
  const headingId = useId();
  const boardRef = useRef<HTMLDivElement>(null);
  // Drag and menu events share a synchronous request lock before React renders the busy state.
  // oxlint-disable-next-line twenty/no-state-useref
  const movePending = useRef(false);
  const [moving, setMoving] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState<string>();
  const [message, setMessage] = useState<{ error: boolean; text: string }>();
  const [transition] = useMutation(TRANSITION_SUPPORT_TICKET, {
    context: { skipRetry: true },
  });
  const statusLabels = useSupportTicketStatusLabels();
  const statuses = Object.keys(statusLabels) as SupportTicketStatus[];
  const sectorNames = new Map(destinations.map(({ id, name }) => [id, name]));
  const inactiveSectorLabel = t`Setor inativo`;
  const activeTicket = tickets.find(({ id }) => id === activeTicketId);
  const availableMoves = activeTicket
    ? getSupportTicketMoves(activeTicket, access)
    : [];
  const linkId = (id: string) => `${headingId}-ticket-${id}`;

  const moveTicket = async (ticket: SupportTicket, targetStatus: unknown) => {
    const move = getSupportTicketMoves(ticket, access).find(
      ({ status }) => status === targetStatus,
    );

    if (!move || movePending.current) {
      return;
    }

    movePending.current = true;
    setMoving(true);
    setMessage(undefined);

    const failureMessage = t`Não foi possível concluir a ação. Confira o chamado e tente novamente.`;
    try {
      const result = await transition({
        variables: { ticketId: ticket.id, action: move.action },
      }).catch(() => undefined);
      const detail = result?.data?.transitionSupportTicket;
      const updated = detail?.ticket;
      if (detail) onMoved(detail);

      await refreshTickets();
      setMessage(
        updated
          ? {
              error: false,
              text: `${t`Done`} · ${statusLabels[updated.status]}`,
            }
          : { error: true, text: failureMessage },
      );
      requestAnimationFrame(() =>
        (
          document.getElementById(linkId(ticket.id)) ?? boardRef.current
        )?.focus(),
      );
    } catch {
      setMessage({ error: true, text: failureMessage });
    } finally {
      movePending.current = false;
      setMoving(false);
    }
  };

  return (
    <DragDropProvider
      sensors={BOARD_SENSORS}
      plugins={BOARD_PLUGINS}
      onDragStart={({ operation: { source } }) => {
        setActiveTicketId(
          typeof source?.id === 'string' ? source.id : undefined,
        );
      }}
      onDragEnd={({ canceled, operation: { source, target } }) => {
        setActiveTicketId(undefined);
        const ticket = tickets.find(({ id }) => id === source?.id);
        if (!canceled && ticket && target) {
          void moveTicket(ticket, target.id);
        }
      }}
    >
      {message && (
        <StyledBoardMessage role={message.error ? 'alert' : 'status'}>
          {message.text}
        </StyledBoardMessage>
      )}
      <StyledBoard
        ref={boardRef}
        role="region"
        aria-label={label}
        aria-busy={moving}
        tabIndex={0}
      >
        {statuses.map((status) => {
          const collapsed = collapsedStatuses.includes(status);
          const toggleLabel =
            (collapsed ? t`Expand` : t`Collapse`) + ': ' + statusLabels[status];
          const columnHeadingId = `${headingId}-${status}`;
          const columnTickets = tickets.filter(
            (ticket) => ticket.status === status,
          );

          return (
            <SupportTicketBoardColumn
              key={status}
              status={status}
              collapsed={collapsed}
              headingId={columnHeadingId}
              canDrop={availableMoves.some((move) => move.status === status)}
            >
              <StyledColumnHeading id={columnHeadingId}>
                <StyledToggle
                  type="button"
                  aria-label={toggleLabel + ' (' + columnTickets.length + ')'}
                  title={toggleLabel}
                  aria-expanded={!collapsed}
                  onClick={() => onToggleStatus(status)}
                >
                  {collapsed && <IconChevronLeft size={16} />}
                  <span data-status={status}>
                    {collapsed ? (
                      statusLabels[status]
                    ) : (
                      <Tag color={SUPPORT_TICKET_STATUS_COLORS[status]}>
                        {statusLabels[status]}
                      </Tag>
                    )}
                  </span>
                  <StyledCount>{columnTickets.length}</StyledCount>
                  {!collapsed && <IconChevronRight size={16} />}
                </StyledToggle>
              </StyledColumnHeading>
              {!collapsed && (
                <StyledCards role="list">
                  {columnTickets.map((ticket) => (
                    <SupportTicketBoardCard
                      key={ticket.id}
                      today={today}
                      selected={selected}
                      onOpen={onOpen}
                      ticket={ticket}
                      route={route}
                      access={access}
                      sectorName={
                        showSector
                          ? (sectorNames.get(ticket.sectorId) ??
                            inactiveSectorLabel)
                          : undefined
                      }
                      isMoving={moving}
                      linkId={linkId(ticket.id)}
                      onMove={(ticket, status) =>
                        void moveTicket(ticket, status)
                      }
                      statusLabels={statusLabels}
                    />
                  ))}
                </StyledCards>
              )}
            </SupportTicketBoardColumn>
          );
        })}
      </StyledBoard>
      <DragOverlay dropAnimation={null}>
        {activeTicket && (
          <StyledDragPreview aria-hidden="true">
            {activeTicket.subject}
          </StyledDragPreview>
        )}
      </DragOverlay>
    </DragDropProvider>
  );
};
