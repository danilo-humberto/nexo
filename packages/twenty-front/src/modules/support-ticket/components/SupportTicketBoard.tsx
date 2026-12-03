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
import { type AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconGripVertical } from 'twenty-ui/icon';
import { Tag } from 'twenty-ui/primitives/data-display';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordCard } from '@/object-record/record-card/components/RecordCard';
import {
  type SupportTicket,
  type SupportTicketAccess,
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
  display: grid;
  flex: 1;
  gap: ${themeCssVariables.spacing[3]};
  grid-auto-columns: min(16rem, 76vw);
  grid-auto-flow: column;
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
  min-width: 0;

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
  min-height: ${themeCssVariables.spacing[10]};
  position: sticky;
  z-index: 1;
`;

const StyledCount = styled.span`
  color: ${themeCssVariables.font.color.tertiary};
`;

const StyledCards = styled.ul`
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  list-style: none;
  margin: 0;
  padding: ${themeCssVariables.spacing[1]} 1px ${themeCssVariables.spacing[3]};
`;

const StyledCard = styled(RecordCard)`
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
  flex: 1;
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[1]};
  min-width: 0;
  overflow-wrap: anywhere;
  padding: ${themeCssVariables.spacing[2]};
  text-decoration: none;

  &:focus-visible {
    outline: 1px solid ${themeCssVariables.color.blue};
  }
`;

const StyledSector = styled.span`
  color: ${themeCssVariables.font.color.secondary};
  font-weight: ${themeCssVariables.font.weight.regular};
`;

const StyledMoveButton = styled.button`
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
  canDrop: boolean;
  children: ReactNode;
};

const SupportTicketBoardColumn = ({
  status,
  headingId,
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
      aria-labelledby={headingId}
      data-drop-available={canDrop || undefined}
      data-drop-target={(canDrop && isDropTarget) || undefined}
    >
      {children}
    </StyledColumn>
  );
};

type SupportTicketBoardCardProps = {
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
  const moves = getSupportTicketMoves(ticket, access);
  const moveLabel = t`Move to`;
  const { ref, handleRef, isDragging } = useDraggable({
    id: ticket.id,
    disabled: isMoving || moves.length === 0,
  });

  return (
    <li ref={ref}>
      <StyledCard data-dragging={isDragging || undefined}>
        <StyledCardLink
          id={linkId}
          to={{
            pathname: getAppPath(route, { ticketId: ticket.id }),
            search: '?layout=kanban',
          }}
        >
          <span>{ticket.subject}</span>
          {sectorName && <StyledSector>{sectorName}</StyledSector>}
          {getMetadata(ticket).map(({ label, value }) => (
            <StyledSector key={label}>
              {label}: {value}
            </StyledSector>
          ))}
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

type SupportTicketBoardProps = {
  label: string;
  route: AppPath.MySupportTickets | AppPath.SupportTicketQueue;
  tickets: SupportTicket[];
  destinations: SupportTicketDestination[];
  showSector: boolean;
  access: SupportTicketAccess;
  refreshTickets: () => Promise<unknown>;
};

export const SupportTicketBoard = ({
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
      const updated = result?.data?.transitionSupportTicket.ticket;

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
          const columnHeadingId = `${headingId}-${status}`;
          const columnTickets = tickets.filter(
            (ticket) => ticket.status === status,
          );

          return (
            <SupportTicketBoardColumn
              key={status}
              status={status}
              headingId={columnHeadingId}
              canDrop={availableMoves.some((move) => move.status === status)}
            >
              <StyledColumnHeading id={columnHeadingId}>
                <Tag color={SUPPORT_TICKET_STATUS_COLORS[status]}>
                  {statusLabels[status]}
                </Tag>
                <StyledCount aria-hidden="true">
                  {columnTickets.length}
                </StyledCount>
              </StyledColumnHeading>
              <StyledCards role="list">
                {columnTickets.map((ticket) => (
                  <SupportTicketBoardCard
                    key={ticket.id}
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
                    onMove={(ticket, status) => void moveTicket(ticket, status)}
                    statusLabels={statusLabels}
                  />
                ))}
              </StyledCards>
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
