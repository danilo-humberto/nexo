import { SettingsPaginationControls } from '@/settings/components/SettingsPaginationControls';
import { SupportSectorCrmAccessDrawer } from '@/settings/support-sectors/components/SupportSectorCrmAccessDrawer';
import {
  GET_SUPPORT_SECTORS_PAGE,
  SUPPORT_SECTORS_FIRST_PAGE,
} from '@/settings/support-sectors/graphql/supportSectorsPage';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { gql, type TypedDocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useId, useRef, useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import { IconChevronRight, IconPlus, IconSearch } from 'twenty-ui/icon';
import { Tag } from 'twenty-ui/primitives/data-display';
import { Button, Checkbox, Switch } from 'twenty-ui/primitives/input';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';
import { CreateSupportSectorDocument } from '~/generated-metadata/graphql';
import { useDebouncedCallback } from 'use-debounce';

const SET_SUPPORT_SECTOR_EXTERNAL_INTAKE: TypedDocumentNode<
  {
    setSupportSectorExternalIntake: {
      id: string;
      acceptsExternalRequests: boolean;
    };
  },
  { sectorId: string; acceptsExternalRequests: boolean }
> = gql`
  mutation SetSupportSectorExternalIntake(
    $sectorId: UUID!
    $acceptsExternalRequests: Boolean!
  ) {
    setSupportSectorExternalIntake(
      sectorId: $sectorId
      acceptsExternalRequests: $acceptsExternalRequests
    ) {
      id
      acceptsExternalRequests
    }
  }
`;

type SectorStatusMutation = TypedDocumentNode<
  { sector: { id: string; isActive: boolean } },
  { sectorId: string }
>;

const DEACTIVATE_SECTOR: SectorStatusMutation = gql`
  mutation DeactivateSupportSector($sectorId: UUID!) {
    sector: deactivateSupportSector(sectorId: $sectorId) {
      id
      isActive
    }
  }
`;

const REACTIVATE_SECTOR: SectorStatusMutation = gql`
  mutation ReactivateSupportSector($sectorId: UUID!) {
    sector: reactivateSupportSector(sectorId: $sectorId) {
      id
      isActive
    }
  }
`;

const StyledForm = styled.form`
  display: grid;
  gap: ${themeCssVariables.spacing[3]};
  justify-items: start;
`;

const StyledCheckboxRow = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledSection = styled.section`
  display: grid;
  gap: ${themeCssVariables.spacing[4]};
  min-width: 0;
`;

const StyledHeader = styled.header`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[3]};
  justify-content: space-between;

  h2 {
    margin: 0 0 ${themeCssVariables.spacing[1]};
  }

  p {
    color: ${themeCssVariables.font.color.secondary};
    margin: 0;
  }
`;

const StyledToolbar = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]};
`;

const StyledSearch = styled.div`
  flex: 1 1 220px;
  max-inline-size: 400px;
`;

const StyledSelect = styled.select`
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  color: ${themeCssVariables.font.color.primary};
  font: inherit;
  min-block-size: 32px;
  padding-inline: ${themeCssVariables.spacing[2]};
`;

const StyledTableViewport = styled.div`
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  max-block-size: min(64vh, 720px);
  overflow: auto;
`;

const StyledTable = styled.table`
  border-spacing: 0;
  inline-size: 100%;
  min-inline-size: 660px;
  text-align: start;

  th,
  td {
    border-block-end: 1px solid ${themeCssVariables.border.color.light};
    padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[4]};
    text-align: start;
  }

  thead th {
    background: ${themeCssVariables.background.secondary};
    color: ${themeCssVariables.font.color.secondary};
    inset-block-start: 0;
    position: sticky;
    white-space: nowrap;
    z-index: 1;
  }

  tbody th {
    inline-size: 34%;
    overflow-wrap: anywhere;
  }

  tbody tr[data-crm-open] {
    background: ${themeCssVariables.background.transparent.light};
  }

  tbody tr:last-child > * {
    border-block-end: 0;
  }
`;

const StyledFooter = styled.div`
  align-items: baseline;
  display: flex;
  flex-wrap: wrap;
  gap: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[4]};
  justify-content: space-between;

  label {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
  }
`;

const booleanFilter = (value: string) =>
  value === '' ? undefined : value === 'true';

export const SettingsSupportSectorsTab = () => {
  const { t } = useLingui();
  const headingId = useId();
  const checkboxLabelId = useId();
  const { enqueueToast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [acceptsExternalRequests, setAcceptsExternalRequests] = useState(false);
  const [crmSector, setCrmSector] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const crmTriggerRef = useRef<HTMLElement | null>(null);
  const [statusTarget, setStatusTarget] = useState<{
    id: string;
    name: string;
    isActive: boolean;
    acceptsExternalRequests: boolean;
  } | null>(null);
  const statusTrigger = useRef<HTMLElement | null>(null);
  const [statusError, setStatusError] = useState('');
  const [changeStatus, { loading: changingStatus }] = useMutation(
    statusTarget?.isActive ? DEACTIVATE_SECTOR : REACTIVATE_SECTOR,
    { context: { skipRetry: true } },
  );
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [intakeFilter, setIntakeFilter] = useState('');
  const [page, setPage] = useState<number>(SUPPORT_SECTORS_FIRST_PAGE.page);
  const [pageSize, setPageSize] = useState<20 | 40>(
    SUPPORT_SECTORS_FIRST_PAGE.pageSize,
  );
  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value.trim());
    setPage(0);
  }, 300);
  const { data, error, loading, refetch } = useQuery(GET_SUPPORT_SECTORS_PAGE, {
    variables: {
      page,
      pageSize,
      search: search || undefined,
      isActive: booleanFilter(statusFilter),
      acceptsExternalRequests: booleanFilter(intakeFilter),
    },
    fetchPolicy: 'network-only',
  });
  const [createSector, { loading: creating }] = useMutation(
    CreateSupportSectorDocument,
  );
  const [setExternalIntake, { loading: updating }] = useMutation(
    SET_SUPPORT_SECTOR_EXTERNAL_INTAKE,
    { context: { skipRetry: true } },
  );
  const result = data?.supportSectorsPage;
  const pageCount = Math.max(
    1,
    Math.ceil((result?.totalCount ?? 0) / pageSize),
  );

  if (result && !loading && page >= pageCount) {
    setPage(pageCount - 1);
  }

  const sectors = result?.items ?? [];
  const confirmStatusChange = async () => {
    if (!statusTarget || changingStatus) return;
    setStatusError('');
    try {
      const { data: changed } = await changeStatus({
        variables: { sectorId: statusTarget.id },
        update(cache) {
          for (const fieldName of [
            'supportSectors',
            'supportTicketDestinations',
          ]) {
            cache.evict({ id: 'ROOT_QUERY', fieldName });
          }
        },
      });
      if (
        !changed?.sector ||
        changed.sector.isActive === statusTarget.isActive
      ) {
        setStatusError(t`Não foi possível atualizar o setor.`);
        return;
      }
      setStatusTarget(null);
      enqueueToast({
        status: 'success',
        children: statusTarget.isActive
          ? t`Setor desativado.`
          : t`Setor reativado.`,
      });
      void refetch().catch(() => undefined);
    } catch {
      setStatusError(
        statusTarget.isActive
          ? t`Não foi possível desativar o setor. Confira se há chamados não fechados ou convites ativos e tente novamente.`
          : t`Não foi possível reativar o setor. Tente novamente.`,
      );
    }
  };

  return (
    <StyledSection aria-labelledby={headingId}>
      <StyledHeader>
        <div>
          <h2 id={headingId}>{t`Setores`}</h2>
          <p>{t`Gerencie os setores e o recebimento de chamados externos.`}</p>
        </div>
        <Button
          type="button"
          variant="solid"
          color="accent"
          startIcon={<IconPlus />}
          aria-expanded={isCreateOpen}
          disabled={creating}
          onClick={() => setIsCreateOpen(!isCreateOpen)}
        >
          {t`Novo setor`}
        </Button>
      </StyledHeader>
      {isCreateOpen && (
        <StyledForm
          onSubmit={async (event) => {
            event.preventDefault();
            if (!name.trim() || creating) {
              return;
            }
            try {
              await createSector({
                variables: { name: name.trim(), acceptsExternalRequests },
                update(cache) {
                  cache.evict({
                    id: 'ROOT_QUERY',
                    fieldName: 'supportSectors',
                  });
                },
              });
              void refetch().catch(() => undefined);
              setName('');
              setAcceptsExternalRequests(false);
              setIsCreateOpen(false);
              enqueueToast({
                status: 'success',
                children: t`Setor cadastrado`,
              });
            } catch {
              enqueueToast({
                status: 'error',
                children: t`Não foi possível cadastrar o setor.`,
              });
            }
          }}
        >
          <SettingsTextInput
            instanceId="support-sector-name"
            label={t`Nome do setor`}
            value={name}
            onChange={setName}
            maxLength={120}
            required
            fullWidth
          />
          <StyledCheckboxRow>
            <Checkbox
              aria-labelledby={checkboxLabelId}
              checked={acceptsExternalRequests}
              onCheckedChange={setAcceptsExternalRequests}
            />
            <span id={checkboxLabelId}>{t`Aceitar chamados externos`}</span>
          </StyledCheckboxRow>
          <Button
            type="submit"
            variant="solid"
            color="accent"
            disabled={creating || !name.trim()}
          >
            {t`Cadastrar`}
          </Button>
        </StyledForm>
      )}
      <StyledToolbar>
        <StyledSearch>
          <SettingsTextInput
            instanceId="support-sector-search"
            aria-label={t`Buscar setor`}
            placeholder={t`Buscar setor`}
            LeftIcon={IconSearch}
            value={searchInput}
            maxLength={120}
            onChange={(value) => {
              setSearchInput(value);
              updateSearch(value);
            }}
            fullWidth
          />
        </StyledSearch>
        <StyledSelect
          aria-label={t`Situação`}
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(0);
          }}
        >
          <option value="">{t`Situação: todas`}</option>
          <option value="true">{t`Ativo`}</option>
          <option value="false">{t`Inativo`}</option>
        </StyledSelect>
        <StyledSelect
          aria-label={t`Chamados externos`}
          value={intakeFilter}
          onChange={(event) => {
            setIntakeFilter(event.target.value);
            setPage(0);
          }}
        >
          <option value="">{t`Chamados externos: todos`}</option>
          <option value="true">{t`Aceita chamados externos`}</option>
          <option value="false">{t`Não aceita chamados externos`}</option>
        </StyledSelect>
      </StyledToolbar>
      {error ? (
        <StyledToolbar>
          <span role="alert">{t`Não foi possível carregar os setores.`}</span>
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => void refetch().catch(() => undefined)}
          >
            {t`Tentar novamente`}
          </Button>
        </StyledToolbar>
      ) : (
        <StyledTableViewport
          role="region"
          aria-labelledby={headingId}
          tabIndex={0}
        >
          <StyledTable aria-busy={loading}>
            <thead>
              <tr>
                <th scope="col">{t`Setor`}</th>
                <th scope="col">{t`Situação`}</th>
                <th scope="col">{t`Chamados externos`}</th>
                <th scope="col">{t`Acesso ao CRM`}</th>
                <th scope="col">{t`Ações`}</th>
              </tr>
            </thead>
            <tbody>
              {sectors.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <span role="status">
                      {loading
                        ? t`Carregando setores…`
                        : t`Nenhum setor encontrado.`}
                    </span>
                  </td>
                </tr>
              )}
              {sectors.map((sector) => (
                <tr
                  key={sector.id}
                  data-crm-open={crmSector?.id === sector.id || undefined}
                >
                  <th scope="row">{sector.name}</th>
                  <td>
                    <Tag color={sector.isActive ? 'green' : 'gray'}>
                      {sector.isActive ? t`Ativo` : t`Inativo`}
                    </Tag>
                  </td>
                  <td>
                    <StyledCheckboxRow>
                      <Switch
                        size="sm"
                        aria-label={t`Aceitar chamados externos em ${sector.name}`}
                        checked={sector.acceptsExternalRequests}
                        disabled={
                          !sector.isActive ||
                          updating ||
                          loading ||
                          changingStatus
                        }
                        onCheckedChange={async (checked) => {
                          try {
                            await setExternalIntake({
                              variables: {
                                sectorId: sector.id,
                                acceptsExternalRequests: checked,
                              },
                            });
                            void refetch().catch(() => undefined);
                          } catch {
                            enqueueToast({
                              status: 'error',
                              children: t`Não foi possível atualizar o setor.`,
                            });
                          }
                        }}
                      />
                      <span aria-hidden="true">
                        {sector.acceptsExternalRequests ? t`Sim` : t`Não`}
                      </span>
                    </StyledCheckboxRow>
                  </td>
                  <td>
                    {sector.isActive && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t`Configurar acesso ao CRM em ${sector.name}`}
                        aria-haspopup="dialog"
                        aria-expanded={crmSector?.id === sector.id}
                        onClick={(event) => {
                          crmTriggerRef.current = event.currentTarget;
                          setCrmSector({ id: sector.id, name: sector.name });
                        }}
                      >
                        <IconChevronRight size={16} />
                      </Button>
                    )}
                  </td>
                  <td>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-haspopup="dialog"
                      aria-label={`${sector.isActive ? t`Desativar setor` : t`Reativar setor`} ${sector.name}`}
                      disabled={loading || updating || changingStatus}
                      onClick={(event) => {
                        statusTrigger.current = event.currentTarget;
                        setStatusError('');
                        setStatusTarget(sector);
                      }}
                    >
                      {sector.isActive ? t`Desativar` : t`Reativar`}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </StyledTable>
        </StyledTableViewport>
      )}
      <StyledFooter>
        <label>
          {t`Setores por página`}
          <StyledSelect
            value={pageSize}
            onChange={(event) => {
              setPageSize(event.target.value === '40' ? 40 : 20);
              setPage(0);
            }}
          >
            <option value="20">20</option>
            <option value="40">40</option>
          </StyledSelect>
        </label>
        {result && !error && page < pageCount && (
          <SettingsPaginationControls
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
            isLoading={loading}
          />
        )}
      </StyledFooter>
      {statusTarget && (
        <Dialog.Root
          open
          disablePointerDismissal
          onOpenChange={(open) => {
            if (!open && !changingStatus) setStatusTarget(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Viewport>
              <Dialog.Popup size="sm" finalFocus={statusTrigger}>
                <Dialog.Header>
                  <Dialog.Title>
                    {statusTarget.isActive
                      ? t`Desativar setor`
                      : t`Reativar setor`}
                  </Dialog.Title>
                  <Dialog.Description>
                    <strong style={{ overflowWrap: 'anywhere' }}>
                      {statusTarget.name}
                    </strong>
                    <br />
                    {statusTarget.isActive
                      ? t`O setor deixará de receber chamados. Os membros, as configurações e o histórico serão mantidos. Antes de continuar, feche ou encaminhe os chamados pendentes e cancele os convites ativos.`
                      : statusTarget.acceptsExternalRequests
                        ? t`O setor voltará a receber chamados internos e externos com as configurações anteriores.`
                        : t`O setor voltará a receber chamados internos com as configurações anteriores.`}
                  </Dialog.Description>
                </Dialog.Header>
                {statusError && (
                  <Dialog.Body>
                    <span
                      role="alert"
                      style={{ color: themeCssVariables.color.red11 }}
                    >
                      {statusError}
                    </span>
                  </Dialog.Body>
                )}
                <Dialog.Footer>
                  <Button
                    variant="outline"
                    disabled={changingStatus}
                    onClick={() => setStatusTarget(null)}
                  >{t`Cancelar`}</Button>
                  <Button
                    variant="solid"
                    color={statusTarget.isActive ? 'danger' : 'accent'}
                    disabled={changingStatus}
                    onClick={() => void confirmStatusChange()}
                  >
                    {statusTarget.isActive ? t`Desativar` : t`Reativar`}
                  </Button>
                </Dialog.Footer>
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {crmSector && (
        <SupportSectorCrmAccessDrawer
          key={crmSector.id}
          sectorId={crmSector.id}
          sectorName={crmSector.name}
          triggerRef={crmTriggerRef}
          onClose={() => setCrmSector(null)}
        />
      )}
    </StyledSection>
  );
};
