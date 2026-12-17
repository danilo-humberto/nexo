import { getTicketOpeningBounds } from '@/support-ticket/utils/getTicketOpeningBounds';
import { StyledFormsHeader } from '@/support-ticket/components/SupportTicketFormEditorStyles';
import { format } from 'date-fns';
import { NetworkStatus } from '@apollo/client';
import { skipToken, useQuery } from '@apollo/client/react';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useId, useRef, useState } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath, isValidUuid } from 'twenty-shared/utils';
import {
  IconArrowsDiagonal,
  IconX,
  IconArrowLeft,
  IconLink,
  IconInbox,
  IconListDetails,
  IconPlus,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Heading } from 'twenty-ui/primitives/typography';
import { useTheme } from 'twenty-ui/theme';
import { FeatureFlagKey } from '~/generated-metadata/graphql';

import { OpenSupportTicketForm } from '@/support-ticket/components/OpenSupportTicketForm';
import { SupportTicketBoard } from '@/support-ticket/components/SupportTicketBoard';
import { SupportTicketDetailPanel } from '@/support-ticket/components/SupportTicketDetailPanel';
import { SupportTicketFormEditor } from '@/support-ticket/components/SupportTicketFormEditor';
import {
  SupportTicketTable,
  type SupportTicketColumns,
} from '@/support-ticket/components/SupportTicketTable';
import {
  StyledSupportTicketBar,
  StyledSupportTicketContent,
  StyledSupportTicketError,
  StyledSupportTicketPage,
  StyledTicketRequiredMark,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  MY_SUPPORT_TICKETS,
  SUPPORT_TICKET_ACCESS,
  SUPPORT_TICKET_DESTINATIONS,
  SUPPORT_TICKET_QUEUE,
  type SupportTicketAccess,
  type SupportTicketDestination,
  type SupportTicketSort,
  type SupportTicketDetail,
  type SupportTicketStatus,
} from '@/support-ticket/graphql/supportTickets';
import {
  SUPPORT_TICKET_VIEW_TYPES,
  SupportTicketViewBar,
  type SupportTicketFilters,
  type SupportTicketViewType,
} from '@/support-ticket/components/SupportTicketViewBar';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { ViewType } from '@/views/types/ViewType';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';
import {
  StyledCreateTicketCard,
  StyledCreateTicketHeader,
  StyledCreateTicketPage,
  StyledFormSectorField,
  StyledFormsContent,
  StyledFormsPage,
  StyledListMessage,
  StyledListPage,
  StyledQueueLayout,
  StyledQueueList,
  StyledQueuePanel,
  StyledListTitle,
  StyledMyTicketContent,
  StyledMyTicketHeader,
  StyledMyTicketPage,
  StyledPagination,
} from '~/pages/support-ticket/SupportTicketPageStyles';

const PAGE_SIZE = 30;

type Mode = 'mine' | 'queue' | 'forms' | 'create';

type SupportTicketListProps = {
  mode: 'mine' | 'queue';
  access: SupportTicketAccess;
  destinations: SupportTicketDestination[];
};

const SupportTicketList = ({
  mode,
  access,
  destinations,
}: SupportTicketListProps) => {
  const { t } = useLingui();
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<SupportTicketFilters>({});
  const [sort, setSort] = useState<SupportTicketSort>();
  const [searchParams, setSearchParams] = useSearchParams();
  const layout = searchParams.get('layout');
  const viewType =
    SUPPORT_TICKET_VIEW_TYPES.find((type) => type.toLowerCase() === layout) ??
    ViewType.TABLE;
  const changeViewType = (nextViewType: SupportTicketViewType) => {
    const nextParams = new URLSearchParams(searchParams);

    if (nextViewType === ViewType.TABLE) {
      nextParams.delete('layout');
    } else {
      nextParams.set('layout', nextViewType.toLowerCase());
    }
    setSearchParams(nextParams, { replace: true });
  };
  const [columns, setColumns] = useState<SupportTicketColumns>({
    sector: true,
    status: true,
  });
  const isTable = viewType === ViewType.TABLE;
  const hasPanel = isTable || viewType === ViewType.KANBAN;
  const [collapsedStatuses, setCollapsedStatuses] = useState<
    SupportTicketStatus[]
  >(['CLOSED']);
  const [movedDetail, setMovedDetail] = useState<SupportTicketDetail>();
  const [selected, setSelected] = useState<string>();
  const [grouped, setGrouped] = useState(false);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [today, setToday] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastTicketLink = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!hasPanel) return;
    const timer = setInterval(
      () => setToday(format(new Date(), 'yyyy-MM-dd')),
      30000,
    );
    return () => clearInterval(timer);
  }, [hasPanel]);
  useEffect(() => {
    if (input.trim() === search) return;
    const timer = setTimeout(() => {
      setSearch(input.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [input, search]);
  useEffect(() => {
    if (selected) {
      closeRef.current?.focus({ preventScroll: true });
      if (viewType === ViewType.KANBAN)
        lastTicketLink.current?.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
        });
    }
  }, [selected, viewType]);
  const openPanel = (id: string, link: HTMLAnchorElement | null) => {
    lastTicketLink.current = link;
    setSelected(id);
  };
  const expandStatus = (status: SupportTicketStatus) =>
    setCollapsedStatuses((previous) =>
      previous.includes(status)
        ? previous.filter((item) => item !== status)
        : previous,
    );
  const closePanel = () => {
    setSelected(undefined);
    requestAnimationFrame(() =>
      lastTicketLink.current?.focus({ preventScroll: true }),
    );
  };
  const range = filters.openingRange;
  const variables = {
    groupDate: isTable && grouped ? today : undefined,
    search: hasPanel && search ? search : undefined,
    ...(range ? getTicketOpeningBounds(range) : {}),
    dueFrom: filters.dueRange?.start,
    dueThrough: filters.dueRange?.end,
    includeNoDueDate: filters.includeNoDueDate,
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE + 1,
    sectorIds: filters.sectorIds,
    statuses: filters.statuses,
    assigneeIds: filters.assigneeIds,
    includeUnassigned: filters.includeUnassigned,
    sort,
  };
  const isMine = mode === 'mine';
  const mine = useQuery(
    MY_SUPPORT_TICKETS,
    isMine ? { variables, fetchPolicy: 'no-cache' } : skipToken,
  );
  const queue = useQuery(
    SUPPORT_TICKET_QUEUE,
    isMine
      ? skipToken
      : {
          variables: {
            ...variables,
            assignedToMe: filters.assignedToMe ?? false,
            requesterIds: filters.requesterIds,
            includeExternal: filters.includeExternal,
          },
          fetchPolicy: 'no-cache',
        },
  );
  const { loading, error, networkStatus, refetch } = isMine ? mine : queue;
  const showLoading =
    loading && (!hasPanel || networkStatus !== NetworkStatus.refetch);
  const tickets =
    (isMine ? mine.data?.mySupportTickets : queue.data?.supportTicketQueue) ??
    [];
  const route = isMine ? AppPath.MySupportTickets : AppPath.SupportTicketQueue;
  const label = isMine ? t`Meus Chamados` : t`Fila de chamados`;
  const pageTickets = tickets.slice(0, PAGE_SIZE);

  const list = (
    <>
      <SupportTicketViewBar
        queueControls={
          hasPanel
            ? {
                grouped,
                toggle: () => {
                  setGrouped(!grouped);
                  setPage(0);
                },
                search: input,
                onSearch: setInput,
              }
            : undefined
        }
        isMine={isMine}
        canFilterBySector={isMine || access.isAdmin}
        destinations={destinations}
        filters={filters}
        onFiltersChange={(nextFilters) => {
          setFilters(nextFilters);
          setPage(0);
        }}
        sort={sort}
        onSortChange={(nextSort) => {
          setSort(nextSort);
          setPage(0);
        }}
        columns={columns}
        onColumnsChange={setColumns}
        viewType={viewType}
        onViewTypeChange={(next) => {
          setSelected(undefined);
          setPage(0);
          setInput('');
          setSearch('');
          changeViewType(next);
        }}
      />
      {showLoading && (
        <StyledListMessage role="status">{t`Carregando chamados…`}</StyledListMessage>
      )}
      {error && (
        <StyledListMessage>
          <StyledSupportTicketError role="alert">{t`Não foi possível carregar os chamados.`}</StyledSupportTicketError>
        </StyledListMessage>
      )}
      {!showLoading && !error && (
        <>
          {tickets.length === 0 && (
            <StyledListMessage role="status">
              {isMine
                ? t`Você ainda não tem chamados nesta página.`
                : t`Nenhum chamado para estes filtros.`}
            </StyledListMessage>
          )}
          {viewType === ViewType.KANBAN ? (
            <SupportTicketBoard
              label={label}
              route={route}
              tickets={pageTickets}
              destinations={destinations}
              showSector={columns.sector}
              access={access}
              refreshTickets={refetch}
              selected={selected}
              today={today}
              onOpen={openPanel}
              collapsedStatuses={collapsedStatuses}
              onToggleStatus={(status) =>
                setCollapsedStatuses((previous) =>
                  previous.includes(status)
                    ? previous.filter((item) => item !== status)
                    : [...previous, status],
                )
              }
              onMoved={(detail) => {
                setMovedDetail(detail);
                expandStatus(detail.ticket.status);
              }}
            />
          ) : (
            <SupportTicketTable
              queue={
                isTable
                  ? {
                      today,
                      grouped,
                      selected,
                      open: openPanel,
                    }
                  : undefined
              }
              label={label}
              route={route}
              tickets={pageTickets}
              destinations={destinations}
              columns={columns}
              viewType={viewType}
            />
          )}
          {(hasPanel || page > 0 || tickets.length > PAGE_SIZE) && (
            <StyledPagination>
              {hasPanel && (
                <span style={{ marginRight: 'auto' }}>
                  {pageTickets.length} {t`chamados nesta página`}
                </span>
              )}
              {(page > 0 || tickets.length > PAGE_SIZE) && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage(page - 1)}
                  >{t`Anterior`}</Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={tickets.length <= PAGE_SIZE}
                    onClick={() => setPage(page + 1)}
                  >{t`Próxima`}</Button>
                </>
              )}
            </StyledPagination>
          )}
        </>
      )}
    </>
  );
  if (!hasPanel) return list;
  return (
    <StyledQueueLayout>
      <StyledQueueList>{list}</StyledQueueList>
      {selected && (
        <StyledQueuePanel
          key={selected}
          aria-label={t`Detalhes do chamado`}
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !event.defaultPrevented &&
              event.target === closeRef.current
            )
              closePanel();
          }}
        >
          <header>
            <Link
              aria-label={t`Abrir em tela cheia`}
              title={t`Abrir em tela cheia`}
              to={{
                pathname: getAppPath(route, { ticketId: selected }),
                search: isTable ? '' : '?layout=kanban',
              }}
            >
              <IconArrowsDiagonal size={18} />
            </Link>
            <span>#{selected.slice(0, 6)}</span>
            <button
              type="button"
              ref={closeRef}
              aria-label={t`Fechar painel`}
              onClick={closePanel}
            >
              <IconX size={18} />
            </button>
          </header>
          <SupportTicketDetailPanel
            ticketId={selected}
            access={access}
            destinations={destinations}
            showSplitLayout={false}
            compact
            movedDetail={movedDetail}
            onChanged={(detail) => {
              if (!isTable) expandStatus(detail.ticket.status);
              void refetch();
            }}
          />
        </StyledQueuePanel>
      )}
    </StyledQueueLayout>
  );
};

const CopyPublicSupportTicketLink = () => {
  const { t } = useLingui();
  const currentWorkspace = useAtomStateValue(currentWorkspaceState);
  const { copyToClipboard } = useCopyToClipboard();

  if (!currentWorkspace) {
    return null;
  }

  const url = new URL(
    getAppPath(AppPath.PublicSupportTicketOpen, {
      workspaceId: currentWorkspace.id,
    }),
    currentWorkspace.workspaceUrls.customUrl ??
      currentWorkspace.workspaceUrls.subdomainUrl,
  ).toString();

  return (
    <StyledSupportTicketBar>
      <Button
        variant="outline"
        startIcon={<IconLink />}
        onClick={() => copyToClipboard(url)}
      >
        {t`Copiar link público`}
      </Button>
    </StyledSupportTicketBar>
  );
};

const SupportTicketForms = ({
  access,
  destinations,
  headingId,
  title,
}: {
  access: SupportTicketAccess;
  destinations: SupportTicketDestination[];
  headingId: string;
  title: string;
}) => {
  const { t } = useLingui();
  const { sectorId } = useParams();
  const navigate = useNavigate();
  const editable = destinations.filter(
    ({ id }) => access.isAdmin || id === access.sectorId,
  );
  const selectedSectorId =
    sectorId ?? (editable.length === 1 ? editable[0]?.id : undefined);
  const selectedSector = editable.find(({ id }) => id === selectedSectorId);

  const controls = (
    <>
      <Heading id={headingId} level={1} size="xxl">
        {title}
      </Heading>
      <StyledFormSectorField>
        {t`Setor do formulário`}
        <select
          value={selectedSector?.id ?? ''}
          onChange={(event) =>
            navigate(
              getAppPath(AppPath.SupportTicketForms, {
                sectorId: event.target.value || null,
              }),
            )
          }
        >
          <option value="">{t`Selecione um setor`}</option>
          {editable.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </StyledFormSectorField>
      {editable.length > 0 && <CopyPublicSupportTicketLink />}
    </>
  );

  if (selectedSector) {
    return (
      <SupportTicketFormEditor
        key={selectedSector.id}
        sectorId={selectedSector.id}
        sectorName={selectedSector.name}
        controls={controls}
      />
    );
  }

  return (
    <>
      <StyledFormsHeader>{controls}</StyledFormsHeader>
      {selectedSectorId && !selectedSector && (
        <StyledSupportTicketError role="alert">{t`Você não pode editar o formulário deste setor.`}</StyledSupportTicketError>
      )}

      {editable.length === 0 && (
        <p>{t`Nenhum setor disponível para edição.`}</p>
      )}
    </>
  );
};

const SupportTicketPageContent = ({ mode }: { mode: Mode }) => {
  const { t } = useLingui();
  const theme = useTheme();
  const { ticketId } = useParams();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isCreating = mode === 'create';
  useEffect(() => {
    if (isCreating) {
      headingRef.current?.focus();
    }
  }, [isCreating]);
  const accessQuery = useQuery(SUPPORT_TICKET_ACCESS, {
    fetchPolicy: 'network-only',
  });
  const destinationsQuery = useQuery(SUPPORT_TICKET_DESTINATIONS, {
    fetchPolicy: 'network-only',
  });
  const access = accessQuery.data?.supportTicketAccess;
  const destinations = destinationsQuery.data?.supportTicketDestinations ?? [];
  const title = {
    mine: t`Meus Chamados`,
    queue: t`Chamados`,
    forms: t`Formulários`,
    create: t`Abrir chamado`,
  }[mode];
  const canAccessMode = Boolean(
    access &&
    (mode === 'mine' || isCreating || access.isAdmin || access.sectorId),
  );
  const listRoute =
    mode === 'mine' ? AppPath.MySupportTickets : AppPath.SupportTicketQueue;
  const loading = accessQuery.loading || destinationsQuery.loading;
  const failed = Boolean(accessQuery.error || destinationsQuery.error);
  const cancelCreation = () => {
    if (state?.enteredFromTicketPage === true) {
      navigate(-1);
    } else {
      navigate(getAppPath(AppPath.MySupportTickets, { ticketId: null }), {
        replace: true,
      });
    }
  };
  const isTicketView = mode === 'mine' || mode === 'queue';
  const openTicketAction = isTicketView &&
    canAccessMode &&
    destinations.length > 0 && (
      <Button
        nativeButton={false}
        role="link"
        variant="solid"
        color="accent"
        size="sm"
        startIcon={<IconPlus />}
        render={
          <Link
            to={getAppPath(AppPath.NewSupportTicket)}
            state={{ enteredFromTicketPage: true }}
          />
        }
      >{t`Abrir chamado`}</Button>
    );
  const loadingMessage = t`Carregando central de chamados…`;
  const failureMessage = t`Não foi possível carregar a central de chamados.`;
  const accessMessage = t`Você não tem acesso a esta área da central de chamados.`;
  const noDestinationsMessage = t`Nenhum setor ativo recebe chamados neste espaço.`;

  if (mode === 'create') {
    const canOpenTicket =
      !loading && !failed && canAccessMode && destinations.length > 0;

    return (
      <StyledCreateTicketPage>
        <PageTitle title={title} />
        <StyledCreateTicketCard>
          <StyledCreateTicketHeader>
            <h1 id={headingId} ref={headingRef} tabIndex={-1}>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M4 4h16a2 2 0 0 1 2 2v4a2 2 0 0 0 0 4v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 0 0-4V6a2 2 0 0 1 2-2Z" />
                <path d="M9 12h6m-3-3v6" />
              </svg>
              {title}
            </h1>
            {canOpenTicket && (
              <span>
                <StyledTicketRequiredMark>*</StyledTicketRequiredMark>{' '}
                {t`Campo obrigatório`}
              </span>
            )}
          </StyledCreateTicketHeader>
          {loading && <p role="status">{loadingMessage}</p>}
          {failed && (
            <StyledSupportTicketError role="alert">
              {failureMessage}
            </StyledSupportTicketError>
          )}
          {!loading && !failed && access && !canAccessMode && (
            <StyledSupportTicketError role="alert">
              {accessMessage}
            </StyledSupportTicketError>
          )}
          {!loading &&
            !failed &&
            canAccessMode &&
            destinations.length === 0 && <p>{noDestinationsMessage}</p>}
          {canOpenTicket && (
            <OpenSupportTicketForm
              destinations={destinations}
              headingId={headingId}
              onCancel={cancelCreation}
              onCreated={(id) => {
                navigate(
                  getAppPath(AppPath.MySupportTickets, { ticketId: id }),
                  { replace: true },
                );
              }}
            />
          )}
          {!loading && (failed || destinations.length === 0) && (
            <div>
              <Button type="button" variant="outline" onClick={cancelCreation}>
                {t`Voltar aos chamados`}
              </Button>
            </div>
          )}
        </StyledCreateTicketCard>
      </StyledCreateTicketPage>
    );
  }

  if (isTicketView && !ticketId) {
    const Icon = mode === 'mine' ? IconListDetails : IconInbox;

    return (
      <StyledListPage>
        <PageTitle title={title} />
        <PageCardHeader
          icon={<Icon aria-hidden="true" size={theme.icon.size.md} />}
          title={<StyledListTitle>{title}</StyledListTitle>}
          actionButton={openTicketAction}
        />
        {loading && (
          <StyledListMessage role="status">{loadingMessage}</StyledListMessage>
        )}
        {!loading && (failed || (access && !canAccessMode)) && (
          <StyledListMessage>
            <StyledSupportTicketError role="alert">
              {failed ? failureMessage : accessMessage}
            </StyledSupportTicketError>
          </StyledListMessage>
        )}
        {!loading && !failed && access && canAccessMode && (
          <>
            {mode === 'mine' && destinations.length === 0 && (
              <StyledListMessage>{noDestinationsMessage}</StyledListMessage>
            )}
            <SupportTicketList
              mode={mode}
              access={access}
              destinations={destinations}
            />
          </>
        )}
      </StyledListPage>
    );
  }

  const showSplitDetail = isTicketView;
  const Page =
    mode === 'forms'
      ? StyledFormsPage
      : showSplitDetail
        ? StyledMyTicketPage
        : StyledSupportTicketPage;
  const Content =
    mode === 'forms'
      ? StyledFormsContent
      : showSplitDetail
        ? StyledMyTicketContent
        : StyledSupportTicketContent;
  const Header = showSplitDetail
    ? StyledMyTicketHeader
    : StyledSupportTicketBar;
  const showFormsHeader =
    mode === 'forms' && !loading && !failed && canAccessMode;

  return (
    <Page>
      {(showSplitDetail || mode === 'forms') && <PageTitle title={title} />}
      <Content>
        {!showFormsHeader && (
          <Header>
            <h1 id={headingId}>
              {showSplitDetail && (
                <Link
                  aria-label={t`Voltar aos chamados`}
                  to={{
                    pathname: getAppPath(listRoute, { ticketId: null }),
                    search,
                  }}
                >
                  <IconArrowLeft size={22} />
                </Link>
              )}
              {title}
            </h1>
            {openTicketAction}
          </Header>
        )}
        {loading && <p role="status">{loadingMessage}</p>}
        {failed && (
          <StyledSupportTicketError role="alert">
            {failureMessage}
          </StyledSupportTicketError>
        )}
        {!loading &&
          !failed &&
          access &&
          (canAccessMode ? (
            mode === 'forms' ? (
              <SupportTicketForms
                access={access}
                destinations={destinations}
                headingId={headingId}
                title={title}
              />
            ) : (
              <>
                {!showSplitDetail && (
                  <div>
                    <Link
                      to={{
                        pathname: getAppPath(listRoute, { ticketId: null }),
                        search,
                      }}
                    >{t`Voltar aos chamados`}</Link>
                  </div>
                )}
                {ticketId && isValidUuid(ticketId) ? (
                  <SupportTicketDetailPanel
                    key={ticketId}
                    ticketId={ticketId}
                    access={access}
                    destinations={destinations}
                    showSplitLayout={showSplitDetail}
                    onChanged={(updated) => {
                      if (
                        !access.isAdmin &&
                        updated.ticket.sectorId !== access.sectorId &&
                        updated.ticket.requesterUserId !== access.userId
                      ) {
                        navigate(getAppPath(listRoute, { ticketId: null }), {
                          replace: true,
                        });
                      }
                    }}
                  />
                ) : (
                  <StyledSupportTicketError role="alert">{t`Chamado inválido.`}</StyledSupportTicketError>
                )}
              </>
            )
          ) : (
            <StyledSupportTicketError role="alert">
              {accessMessage}
            </StyledSupportTicketError>
          ))}
      </Content>
    </Page>
  );
};

export const SupportTicketPage = ({ mode }: { mode: Mode }) => {
  const enabled = useIsFeatureEnabled(FeatureFlagKey.IS_SUPPORT_CENTER_ENABLED);

  return enabled ? (
    <SupportTicketPageContent key={mode} mode={mode} />
  ) : (
    <Navigate to={getAppPath(AppPath.NotFound)} replace />
  );
};
