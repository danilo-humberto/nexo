import { NetworkStatus } from '@apollo/client';
import { skipToken, useQuery } from '@apollo/client/react';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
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
import { IconInbox, IconListDetails, IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Heading } from 'twenty-ui/primitives/typography';
import { MOBILE_VIEWPORT, themeCssVariables, useTheme } from 'twenty-ui/theme';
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
  StyledSupportTicketField,
  StyledSupportTicketPage,
  StyledSupportTicketStack,
} from '@/support-ticket/components/SupportTicketLayout';
import {
  MY_SUPPORT_TICKETS,
  SUPPORT_TICKET_ACCESS,
  SUPPORT_TICKET_DESTINATIONS,
  SUPPORT_TICKET_QUEUE,
  type SupportTicketAccess,
  type SupportTicketDestination,
  type SupportTicketSort,
} from '@/support-ticket/graphql/supportTickets';
import {
  SUPPORT_TICKET_VIEW_TYPES,
  SupportTicketViewBar,
  type SupportTicketFilters,
  type SupportTicketViewType,
} from '@/support-ticket/components/SupportTicketViewBar';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageContainer } from '@/ui/layout/page/components/PageContainer';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { ViewType } from '@/views/types/ViewType';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';

const PAGE_SIZE = 30;

const StyledMyTicketPage = styled(PageContainer)`
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    padding-bottom: ${themeCssVariables.spacing[20]};
  }
`;

const StyledMyTicketContent = styled.div`
  container: support-ticket-detail / inline-size;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    flex: 1 0 auto;
  }

  > p {
    margin: ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[6]};
  }
`;

const StyledMyTicketHeader = styled(StyledSupportTicketBar)`
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[6]};

  h1 {
    font-size: ${themeCssVariables.font.size.lg};
    margin: 0;
  }
`;

const StyledListPage = styled(PageContainer)`
  flex: 1;
  min-height: 0;
  min-width: 0;

  @media (max-width: ${MOBILE_VIEWPORT}px) {
    padding-bottom: ${themeCssVariables.spacing[20]};
  }
`;

const StyledListTitle = styled.h1`
  font: inherit;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StyledListMessage = styled.div`
  color: ${themeCssVariables.font.color.secondary};
  padding: ${themeCssVariables.spacing[3]};
`;

const StyledPagination = styled.div`
  align-items: center;
  border-top: 1px solid ${themeCssVariables.border.color.light};
  display: flex;
  gap: ${themeCssVariables.spacing[3]};
  justify-content: flex-end;
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[3]};
`;

const StyledFormSectorField = styled(StyledSupportTicketField)`
  inline-size: min(100%, 24rem);
`;

const StyledCreateTicketContent = styled(StyledSupportTicketContent)`
  container: support-ticket-create / inline-size;
`;

const StyledCreateTicketLayout = styled.div`
  align-items: start;
  display: grid;
  gap: ${themeCssVariables.spacing[8]};
  grid-template-columns: minmax(0, 1fr);

  @container support-ticket-create (min-width: 660px) {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  }
`;

const StyledCreateTicketGuide = styled.header`
  display: grid;
  gap: ${themeCssVariables.spacing[3]};

  h1 {
    font-size: ${themeCssVariables.font.size.xxl};
    margin: 0;
  }

  p {
    color: ${themeCssVariables.font.color.secondary};
    line-height: 1.5;
    margin: 0;
  }
`;

const StyledCreateTicketTip = styled.div`
  border-inline-start: 2px solid ${themeCssVariables.border.color.strong};
  display: grid;
  gap: ${themeCssVariables.spacing[1]};
  margin-block-start: ${themeCssVariables.spacing[4]};
  padding-inline-start: ${themeCssVariables.spacing[3]};

  h2 {
    font-size: ${themeCssVariables.font.size.md};
    margin: 0;
  }
`;

const StyledCreateTicketFormColumn = styled.div`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  min-width: 0;

  @container support-ticket-create (min-width: 660px) {
    border-inline-start: 1px solid ${themeCssVariables.border.color.strong};
    padding-inline-start: ${themeCssVariables.spacing[8]};
  }

  form > label > :is(input, select, textarea) {
    border-color: ${themeCssVariables.border.color.strong};
    min-height: 40px;
  }

  form > label > :is(input, textarea)::placeholder {
    color: ${themeCssVariables.font.color.secondary};
    opacity: 1;
  }
`;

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
  const variables = {
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE + 1,
    sectorId: filters.sectorId,
    status: filters.status,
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
          },
          fetchPolicy: 'no-cache',
        },
  );
  const { loading, error, networkStatus, refetch } = isMine ? mine : queue;
  const showLoading =
    loading &&
    (viewType !== ViewType.KANBAN || networkStatus !== NetworkStatus.refetch);
  const tickets =
    (isMine ? mine.data?.mySupportTickets : queue.data?.supportTicketQueue) ??
    [];
  const route = isMine ? AppPath.MySupportTickets : AppPath.SupportTicketQueue;
  const label = isMine ? t`Meus Chamados` : t`Fila de chamados`;
  const pageTickets = tickets.slice(0, PAGE_SIZE);

  return (
    <>
      <SupportTicketViewBar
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
        onViewTypeChange={changeViewType}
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
            />
          ) : (
            <SupportTicketTable
              label={label}
              route={route}
              tickets={pageTickets}
              destinations={destinations}
              columns={columns}
              viewType={viewType}
            />
          )}
          {(page > 0 || tickets.length > PAGE_SIZE) && (
            <StyledPagination>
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
            </StyledPagination>
          )}
        </>
      )}
    </>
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
      <Button variant="outline" onClick={() => copyToClipboard(url)}>
        {t`Copiar link de abertura pública`}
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

  return (
    <StyledSupportTicketStack>
      <StyledSupportTicketBar>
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
      </StyledSupportTicketBar>
      {selectedSector && (
        <SupportTicketFormEditor
          key={selectedSector.id}
          sectorId={selectedSector.id}
          sectorName={selectedSector.name}
        />
      )}
      {selectedSectorId && !selectedSector && (
        <StyledSupportTicketError role="alert">{t`Você não pode editar o formulário deste setor.`}</StyledSupportTicketError>
      )}
      {editable.length > 0 && <CopyPublicSupportTicketLink />}
      {editable.length === 0 && (
        <p>{t`Nenhum setor disponível para edição.`}</p>
      )}
    </StyledSupportTicketStack>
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
      <StyledSupportTicketPage>
        <PageTitle title={title} />
        <StyledCreateTicketContent>
          <StyledCreateTicketLayout>
            <StyledCreateTicketGuide>
              <h1 id={headingId} ref={headingRef} tabIndex={-1}>
                {title}
              </h1>
              {canOpenTicket && (
                <>
                  <p>
                    {t`Escolha o setor responsável e descreva o que aconteceu.`}
                  </p>
                  <StyledCreateTicketTip>
                    <h2>{t`O que incluir`}</h2>
                    <p>
                      {t`Diga onde ocorreu o problema, o que você esperava e o que aconteceu.`}
                    </p>
                  </StyledCreateTicketTip>
                </>
              )}
            </StyledCreateTicketGuide>
            <StyledCreateTicketFormColumn>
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
                  <Button
                    type="button"
                    variant="outline"
                    onClick={cancelCreation}
                  >
                    {t`Voltar aos chamados`}
                  </Button>
                </div>
              )}
            </StyledCreateTicketFormColumn>
          </StyledCreateTicketLayout>
        </StyledCreateTicketContent>
      </StyledSupportTicketPage>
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
  const Page = showSplitDetail ? StyledMyTicketPage : StyledSupportTicketPage;
  const Content = showSplitDetail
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
            <h1 id={headingId}>{title}</h1>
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
