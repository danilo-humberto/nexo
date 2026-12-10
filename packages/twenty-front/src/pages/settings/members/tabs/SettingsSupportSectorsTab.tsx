import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { SettingsPaginationControls } from '@/settings/components/SettingsPaginationControls';
import {
  GET_SUPPORT_SECTORS_PAGE,
  SUPPORT_SECTORS_FIRST_PAGE,
} from '@/settings/support-sectors/graphql/supportSectorsPage';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { gql, type TypedDocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { Fragment, useId, useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import {
  IconChevronDown,
  IconChevronRight,
  IconPlus,
  IconSearch,
} from 'twenty-ui/icon';
import { Tag } from 'twenty-ui/primitives/data-display';
import { Button, Checkbox, Switch } from 'twenty-ui/primitives/input';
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

const GET_SECTOR_CRM_OBJECTS: TypedDocumentNode<
  { supportSectorCrmConfiguration: { objectIds: string[]; tools: string[] } },
  { sectorId: string }
> = gql`
  query GetSupportSectorCrmObjects($sectorId: UUID!) {
    supportSectorCrmConfiguration(sectorId: $sectorId) {
      objectIds
      tools
    }
  }
`;

const SET_SECTOR_CRM_OBJECTS: TypedDocumentNode<
  { setSupportSectorCrmObjects: string[] },
  { sectorId: string; objectIds: string[]; tools: string[] }
> = gql`
  mutation SetSupportSectorCrmObjects(
    $sectorId: UUID!
    $objectIds: [UUID!]!
    $tools: [String!]!
  ) {
    setSupportSectorCrmObjects(
      sectorId: $sectorId
      objectIds: $objectIds
      tools: $tools
    )
  }
`;

const StyledObjectOption = styled.label`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  min-block-size: 44px;
`;

const SectorCrmObjectsForm = ({ sectorId }: { sectorId: string }) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const formLabelId = useId();
  const { objectMetadataItems } = useObjectMetadataItems();
  const { data, error, refetch } = useQuery(GET_SECTOR_CRM_OBJECTS, {
    variables: { sectorId },
    fetchPolicy: 'network-only',
  });
  const [save, { loading: saving }] = useMutation(SET_SECTOR_CRM_OBJECTS);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [toolDraft, setToolDraft] = useState<string[] | null>(null);

  if (error) {
    return <p role="alert">{t`Não foi possível carregar o acesso ao CRM.`}</p>;
  }

  if (!data) {
    return <p role="status">{t`Carregando acesso ao CRM…`}</p>;
  }

  const selected = draft ?? data.supportSectorCrmConfiguration.objectIds;
  const tools = toolDraft ?? data.supportSectorCrmConfiguration.tools;
  const crmToolOptions = [
    { id: 'workflow', label: t`Workflows` },
    { id: 'dashboard', label: t`Painéis e páginas` },
    { id: 'agent', label: t`Agentes e chat` },
  ];
  const activeObjects = objectMetadataItems.filter((object) => object.isActive);

  return (
    <StyledForm
      aria-labelledby={formLabelId}
      onSubmit={async (event) => {
        event.preventDefault();
        if ((draft === null && toolDraft === null) || saving) {
          return;
        }
        try {
          await save({ variables: { sectorId, objectIds: selected, tools } });
          await refetch();
          setDraft(null);
          setToolDraft(null);
          enqueueToast({
            status: 'success',
            children: t`Acesso ao CRM salvo.`,
          });
        } catch {
          enqueueToast({
            status: 'error',
            children: t`Não foi possível salvar o acesso ao CRM.`,
          });
        }
      }}
    >
      <fieldset disabled={saving}>
        <legend id={formLabelId}>{t`Objetos do CRM liberados`}</legend>
        {activeObjects.map((object) => (
          <StyledObjectOption key={object.id}>
            <input
              type="checkbox"
              name="crmObject"
              value={object.id}
              checked={selected.includes(object.id)}
              onChange={(event) => {
                const checked = event.target.checked;
                setDraft((currentDraft) => {
                  const current =
                    currentDraft ??
                    data.supportSectorCrmConfiguration.objectIds;
                  return checked
                    ? [...current, object.id]
                    : current.filter((id) => id !== object.id);
                });
              }}
            />
            {object.labelPlural}
          </StyledObjectOption>
        ))}
      </fieldset>
      <fieldset disabled={saving}>
        <legend>{t`Ferramentas do CRM liberadas`}</legend>
        {crmToolOptions.map((tool) => (
          <StyledObjectOption key={tool.id}>
            <input
              type="checkbox"
              name="crmTool"
              value={tool.id}
              checked={tools.includes(tool.id)}
              onChange={(event) => {
                setToolDraft(
                  event.target.checked
                    ? [...tools, tool.id]
                    : tools.filter((id) => id !== tool.id),
                );
              }}
            />
            {tool.label}
          </StyledObjectOption>
        ))}
      </fieldset>
      <Button
        type="submit"
        variant="solid"
        color="accent"
        disabled={saving || (draft === null && toolDraft === null)}
      >
        {t`Salvar acesso ao CRM`}
      </Button>
    </StyledForm>
  );
};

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
  min-inline-size: 500px;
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
    inline-size: 44%;
    overflow-wrap: anywhere;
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
  const [openCrmSectorId, setOpenCrmSectorId] = useState<string | null>(null);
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
              </tr>
            </thead>
            <tbody>
              {sectors.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <span role="status">
                      {loading
                        ? t`Carregando setores…`
                        : t`Nenhum setor encontrado.`}
                    </span>
                  </td>
                </tr>
              )}
              {sectors.map((sector) => {
                const isCrmOpen =
                  openCrmSectorId === sector.id && sector.isActive;

                return (
                  <Fragment key={sector.id}>
                    <tr>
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
                            disabled={!sector.isActive || updating || loading}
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
                            aria-expanded={isCrmOpen}
                            onClick={() =>
                              setOpenCrmSectorId(isCrmOpen ? null : sector.id)
                            }
                          >
                            {isCrmOpen ? (
                              <IconChevronDown size={16} />
                            ) : (
                              <IconChevronRight size={16} />
                            )}
                          </Button>
                        )}
                      </td>
                    </tr>
                    {isCrmOpen && (
                      <tr>
                        <td colSpan={4}>
                          <SectorCrmObjectsForm sectorId={sector.id} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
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
    </StyledSection>
  );
};
