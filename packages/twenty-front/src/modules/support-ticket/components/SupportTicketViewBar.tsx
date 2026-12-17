import { useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { parseISO } from 'date-fns';
import { type ReactNode, useId, useState } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import {
  IconStack2,
  IconCalendar,
  IconCircleDot,
  IconInbox,
  IconUser,
} from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { type SupportTicketColumns } from '@/support-ticket/components/SupportTicketTable';
import {
  SUPPORT_TICKET_FILTER_ASSIGNEES,
  SUPPORT_TICKET_FILTER_REQUESTERS,
  type SupportTicketDestination,
  type SupportTicketSort,
  type SupportTicketStatus,
} from '@/support-ticket/graphql/supportTickets';
import { useSupportTicketStatusLabels } from '@/support-ticket/hooks/useSupportTicketStatusLabels';
import { DropdownButton } from '@/ui/layout/dropdown/components/DropdownButton';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { TopBar } from '@/ui/layout/top-bar/components/TopBar';
import {
  getViewTypeLabel,
  ViewType,
  viewTypeIconMapping,
} from '@/views/types/ViewType';

export const SUPPORT_TICKET_VIEW_TYPES = [
  ViewType.TABLE,
  ViewType.LIST,
  ViewType.KANBAN,
] as const;

export type SupportTicketViewType = (typeof SUPPORT_TICKET_VIEW_TYPES)[number];

const StyledViewLabel = styled.span`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  padding-inline: ${themeCssVariables.spacing[1]};
`;

type ViewMenuProps = {
  label: string;
  children: ReactNode;
  defaultPage?: string;
  multiple?: boolean;
  active?: boolean;
};

const ViewMenu = ({
  label,
  children,
  defaultPage,
  multiple,
  active,
}: ViewMenuProps) => {
  const dropdownId = useId();

  return (
    <DropdownRoot
      dropdownId={dropdownId}
      type="menu"
      defaultPage={defaultPage}
      multiple={multiple}
    >
      <Dropdown.Trigger
        render={
          <DropdownButton color={active ? 'accent' : 'neutral'}>
            {label}
          </DropdownButton>
        }
      />
      <DropdownContent
        aria-label={label}
        align="end"
        sideOffset={8}
        width={264}
      >
        {children}
      </DropdownContent>
    </DropdownRoot>
  );
};

type DateRange = { start: string; end: string };

export type SupportTicketFilters = {
  openingRange?: DateRange;
  dueRange?: DateRange;
  includeNoDueDate?: boolean;
  statuses?: SupportTicketStatus[];
  sectorIds?: string[];
  assignedToMe?: boolean;
  requesterIds?: string[];
  includeExternal?: boolean;
  assigneeIds?: string[];
  includeUnassigned?: boolean;
};

const StyledQueueControls = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  button,
  input {
    font: inherit;
    color: inherit;
    background: transparent;
    border-radius: 5px;
    border: 1px solid ${themeCssVariables.border.color.medium};
    padding: 5px 8px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    white-space: nowrap;
  }
  button[aria-pressed='true'] {
    color: ${themeCssVariables.color.blue11};
    background: ${themeCssVariables.color.blue3};
  }
  input {
    width: clamp(115px, 14vw, 215px);
  }
  @container ticket-list (max-width:760px) {
    button span {
      display: none;
    }
  }
`;
type SupportTicketViewBarProps = {
  queueControls?: {
    grouped: boolean;
    toggle: () => void;
    search: string;
    onSearch: (value: string) => void;
  };
  isMine: boolean;
  canFilterBySector: boolean;
  destinations: SupportTicketDestination[];
  filters: SupportTicketFilters;
  onFiltersChange: (filters: SupportTicketFilters) => void;
  sort?: SupportTicketSort;
  onSortChange: (sort?: SupportTicketSort) => void;
  columns: SupportTicketColumns;
  onColumnsChange: (columns: SupportTicketColumns) => void;
  viewType: SupportTicketViewType;
  onViewTypeChange: (viewType: SupportTicketViewType) => void;
};

type MultiSelectFilterProps<T extends string> = {
  title: string;
  defaultLabel: string;
  options: { id: T; name: string }[];
  selectedIds: T[];
  onChange: (ids: T[] | undefined) => void;
};

const MultiSelectFilter = <T extends string>({
  title,
  defaultLabel,
  options,
  selectedIds,
  onChange,
}: MultiSelectFilterProps<T>) => {
  const { t } = useLingui();
  const clear = () => onChange(undefined);

  return (
    <>
      <Dropdown.Header>
        <Dropdown.Back>{t`Back`}</Dropdown.Back>
        <Dropdown.Title>{title}</Dropdown.Title>
      </Dropdown.Header>
      <Dropdown.Section scrollable>
        <Dropdown.OptionItem
          selected={selectedIds.length === 0}
          indicator="checkbox"
          closeOnSelect={false}
          onSelect={clear}
        >
          {defaultLabel}
        </Dropdown.OptionItem>
        {options.map(({ id, name }) => {
          const selected = selectedIds.includes(id);

          return (
            <Dropdown.OptionItem
              key={id}
              selected={selected}
              indicator="checkbox"
              closeOnSelect={false}
              onSelect={() => {
                const next = selected
                  ? selectedIds.filter((value) => value !== id)
                  : [...selectedIds, id];
                onChange(next.length ? next : undefined);
              }}
            >
              {name}
            </Dropdown.OptionItem>
          );
        })}
      </Dropdown.Section>
      {selectedIds.length > 0 && (
        <>
          <Dropdown.Separator />
          <Dropdown.ActionItem closeOnClick={false} onClick={clear}>
            {t`Clear selection`}
          </Dropdown.ActionItem>
        </>
      )}
    </>
  );
};

type PeopleFilterProps = {
  title: string;
  people: { id: string; name: string }[];
  selectedIds: string[];
  extraLabel: string;
  extraSelected: boolean;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  onChange: (ids: string[], extraSelected: boolean) => void;
};

const PeopleFilter = ({
  title,
  people,
  selectedIds,
  extraLabel,
  extraSelected,
  loading,
  failed,
  retry,
  onChange,
}: PeopleFilterProps) => {
  const { t } = useLingui();
  const [search, setSearch] = useState('');
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const matchesSearch = (name: string) =>
    name.toLocaleLowerCase().includes(normalizedSearch);
  const showExtra = matchesSearch(extraLabel);
  const options = people.filter(({ name }) => matchesSearch(name));

  return (
    <>
      <Dropdown.Header>
        <Dropdown.Back>{t`Back`}</Dropdown.Back>
        <Dropdown.Title>{title}</Dropdown.Title>
      </Dropdown.Header>
      <Dropdown.Search
        aria-label={t`Search`}
        placeholder={t`Search`}
        value={search}
        onValueChange={setSearch}
      />
      <Dropdown.Section scrollable>
        {showExtra && (
          <Dropdown.OptionItem
            selected={extraSelected}
            indicator="checkbox"
            closeOnSelect={false}
            onSelect={() => onChange(selectedIds, !extraSelected)}
          >
            {extraLabel}
          </Dropdown.OptionItem>
        )}
        {loading ? (
          <Dropdown.Empty>{t`Loading...`}</Dropdown.Empty>
        ) : failed ? (
          <Dropdown.ActionItem onClick={retry} closeOnClick={false}>
            {t`Retry`}
          </Dropdown.ActionItem>
        ) : !showExtra && options.length === 0 ? (
          <Dropdown.Empty>{t`No results found`}</Dropdown.Empty>
        ) : (
          options.map(({ id, name }) => {
            const selected = selectedIds.includes(id);

            return (
              <Dropdown.OptionItem
                key={id}
                selected={selected}
                indicator="checkbox"
                closeOnSelect={false}
                onSelect={() =>
                  onChange(
                    selected
                      ? selectedIds.filter((value) => value !== id)
                      : [...selectedIds, id],
                    extraSelected,
                  )
                }
              >
                {name}
              </Dropdown.OptionItem>
            );
          })
        )}
      </Dropdown.Section>
      {(selectedIds.length > 0 || extraSelected) && (
        <>
          <Dropdown.Separator />
          <Dropdown.ActionItem
            closeOnClick={false}
            onClick={() => onChange([], false)}
          >
            {t`Clear selection`}
          </Dropdown.ActionItem>
        </>
      )}
    </>
  );
};

type FilterControls = Pick<
  SupportTicketViewBarProps,
  'filters' | 'onFiltersChange'
>;

const StyledDateField = styled.label`
  display: grid;
  gap: ${themeCssVariables.spacing[1]};
  padding: ${themeCssVariables.spacing[2]};
  color: ${themeCssVariables.font.color.secondary};

  input {
    background: ${themeCssVariables.background.primary};
    border: 1px solid ${themeCssVariables.border.color.strong};
    border-radius: ${themeCssVariables.border.radius.md};
    color: ${themeCssVariables.font.color.primary};
    font: inherit;
    padding: ${themeCssVariables.spacing[2]};
    min-width: 0;
  }
`;

const DateRangeFilter = ({
  title,
  range,
  includeNoDueDate,
  onChange,
}: {
  title: string;
  range?: DateRange;
  includeNoDueDate?: boolean;
  onChange: (range?: DateRange, includeNoDueDate?: boolean) => void;
}) => {
  const { t } = useLingui();
  const [start, setStart] = useState(range?.start ?? '');
  const [end, setEnd] = useState(range?.end ?? '');
  const [withoutDate, setWithoutDate] = useState(includeNoDueDate ?? false);
  const hasDates = Boolean(start || end);
  const reversed = Boolean(start && end && start > end);

  return (
    <>
      <Dropdown.Header>
        <Dropdown.Back>{t`Back`}</Dropdown.Back>
        <Dropdown.Title>{title}</Dropdown.Title>
      </Dropdown.Header>
      {includeNoDueDate !== undefined && (
        <Dropdown.OptionItem
          selected={withoutDate}
          indicator="checkbox"
          closeOnSelect={false}
          onSelect={() => setWithoutDate(!withoutDate)}
        >
          {t`Sem vencimento`}
        </Dropdown.OptionItem>
      )}
      <StyledDateField>
        {t`Start date`}
        <input
          type="date"
          value={start}
          min="0001-01-01"
          max={end || '9999-12-31'}
          onChange={(event) => setStart(event.target.value)}
        />
      </StyledDateField>
      <StyledDateField>
        {t`End date`}
        <input
          type="date"
          value={end}
          min={start || '0001-01-01'}
          max="9999-12-31"
          onChange={(event) => setEnd(event.target.value)}
        />
      </StyledDateField>
      {reversed && (
        <Dropdown.Empty>{t`End date must be after start date.`}</Dropdown.Empty>
      )}
      <Dropdown.Separator />
      <Dropdown.ActionItem
        disabled={
          hasDates
            ? start.length !== 10 || end.length !== 10 || reversed
            : !withoutDate
        }
        onClick={() =>
          onChange(
            hasDates ? { start, end } : undefined,
            withoutDate || undefined,
          )
        }
      >
        {t`Apply`}
      </Dropdown.ActionItem>
      {(range || includeNoDueDate) && (
        <Dropdown.ActionItem onClick={() => onChange(undefined)}>
          {t`Clear selection`}
        </Dropdown.ActionItem>
      )}
    </>
  );
};

const AssigneeFilter = ({
  isMine,
  filters,
  onFiltersChange,
}: FilterControls & { isMine: boolean }) => {
  const { t } = useLingui();
  const { data, loading, error, refetch } = useQuery(
    SUPPORT_TICKET_FILTER_ASSIGNEES,
    { variables: { mine: isMine }, fetchPolicy: 'no-cache' },
  );
  return (
    <PeopleFilter
      title={t`Responsáveis`}
      people={(data?.supportTicketFilterAssignees ?? []).map(
        ({ userWorkspaceId, displayName }) => ({
          id: userWorkspaceId,
          name: displayName || t`Membro do setor`,
        }),
      )}
      selectedIds={filters.assigneeIds ?? []}
      extraLabel={t`Não atribuído`}
      extraSelected={Boolean(filters.includeUnassigned)}
      loading={loading}
      failed={Boolean(error)}
      retry={() => void refetch()}
      onChange={(ids, includeUnassigned) =>
        onFiltersChange({
          ...filters,
          assignedToMe: includeUnassigned ? false : filters.assignedToMe,
          assigneeIds: ids.length ? ids : undefined,
          includeUnassigned,
        })
      }
    />
  );
};

const RequesterFilter = ({ filters, onFiltersChange }: FilterControls) => {
  const { t } = useLingui();
  const { data, loading, error, refetch } = useQuery(
    SUPPORT_TICKET_FILTER_REQUESTERS,
    { fetchPolicy: 'no-cache' },
  );
  return (
    <PeopleFilter
      title={t`Aberto por`}
      people={(data?.supportTicketFilterRequesters ?? []).map(
        ({ userId, displayName }) => ({
          id: userId,
          name: displayName || t`Usuário indisponível`,
        }),
      )}
      selectedIds={filters.requesterIds ?? []}
      extraLabel={t`Usuário externo`}
      extraSelected={Boolean(filters.includeExternal)}
      loading={loading}
      failed={Boolean(error)}
      retry={() => void refetch()}
      onChange={(ids, includeExternal) =>
        onFiltersChange({
          ...filters,
          requesterIds: ids.length ? ids : undefined,
          includeExternal,
        })
      }
    />
  );
};

export const SupportTicketViewBar = ({
  queueControls,
  isMine,
  canFilterBySector,
  destinations,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  columns,
  onColumnsChange,
  viewType,
  onViewTypeChange,
}: SupportTicketViewBarProps) => {
  const { i18n, t } = useLingui();
  const statusLabels = useSupportTicketStatusLabels();
  const filterLabel = t`Filter`;
  const sortLabel = t`Sort`;
  const optionsLabel = t`Options`;
  const layoutLabel = t`Layout`;
  const currentLayoutLabel = t(getViewTypeLabel(viewType));
  const ViewIcon = viewTypeIconMapping(viewType);
  const sectorLabel = t`Setor`;
  const statusLabel = t`Status`;
  const subjectLabel = t`Assunto`;
  const updatedLabel = t`Last updated`;
  const ascending = t`Ascending`;
  const descending = t`Descending`;
  const selectedStatuses = filters.statuses ?? [];
  const activeStatusLabel =
    selectedStatuses.length > 1
      ? String(selectedStatuses.length)
      : selectedStatuses[0] && statusLabels[selectedStatuses[0]];
  const selectedSectorIds = filters.sectorIds ?? [];
  const activeSectorLabel =
    selectedSectorIds.length > 1
      ? String(selectedSectorIds.length)
      : destinations.find(({ id }) => id === selectedSectorIds[0])?.name;
  const requesterCount =
    (filters.requesterIds?.length ?? 0) + (filters.includeExternal ? 1 : 0);
  const assigneeCount =
    (filters.assigneeIds?.length ?? 0) + (filters.includeUnassigned ? 1 : 0);
  const dateFilters = [
    { key: 'openingRange', page: 'opening-date', title: t`Data de abertura` },
    { key: 'dueRange', page: 'due-date', title: t`Vencimento` },
  ] as const;
  const dateLabel = (range?: DateRange) =>
    range
      ? new Intl.DateTimeFormat(i18n.locale, {
          dateStyle: 'short',
        }).formatRange(parseISO(range.start), parseISO(range.end))
      : undefined;
  const hasFilters = Boolean(
    filters.includeNoDueDate ||
    dateFilters.some(({ key }) => filters[key]) ||
    selectedStatuses.length ||
    selectedSectorIds.length ||
    filters.assignedToMe ||
    requesterCount ||
    assigneeCount,
  );
  const sortGroups = [
    {
      label: updatedLabel,
      values: ['UPDATED_ASC', 'UPDATED_DESC'],
    },
    {
      label: subjectLabel,
      values: ['SUBJECT_ASC', 'SUBJECT_DESC'],
    },
  ] as const;
  const visibleColumns = [
    { key: 'sector', label: sectorLabel },
    { key: 'status', label: statusLabel },
  ] as const;

  return (
    <TopBar
      leftComponent={
        <StyledViewLabel>
          <ViewIcon aria-hidden="true" size={16} />
          {currentLayoutLabel}
        </StyledViewLabel>
      }
      rightComponent={
        <>
          {queueControls && (
            <StyledQueueControls>
              {viewType === ViewType.TABLE && (
                <button
                  type="button"
                  aria-label={t`Agrupar por vencimento`}
                  title={t`Agrupar por vencimento`}
                  aria-pressed={queueControls.grouped}
                  onClick={queueControls.toggle}
                >
                  <IconStack2 size={16} />
                  <span>{t`Agrupar por vencimento`}</span>
                </button>
              )}
              <input
                type="search"
                placeholder={t`Buscar chamados`}
                aria-label={t`Buscar por assunto`}
                maxLength={200}
                value={queueControls.search}
                onChange={(e) => queueControls.onSearch(e.target.value)}
              />
            </StyledQueueControls>
          )}
          <ViewMenu
            label={filterLabel}
            defaultPage="filters"
            active={hasFilters}
            multiple
          >
            <Dropdown.Page id="filters">
              <Dropdown.Section>
                <Dropdown.ActionItem
                  page="status"
                  hasSubmenu
                  description={activeStatusLabel}
                  startIcon={<IconCircleDot />}
                >
                  {statusLabel}
                </Dropdown.ActionItem>
                {canFilterBySector && (
                  <Dropdown.ActionItem
                    page="sector"
                    hasSubmenu
                    description={activeSectorLabel}
                    startIcon={<IconInbox />}
                  >
                    {sectorLabel}
                  </Dropdown.ActionItem>
                )}
                {!isMine && (
                  <Dropdown.ActionItem
                    page="requesters"
                    hasSubmenu
                    description={
                      requesterCount ? String(requesterCount) : undefined
                    }
                    startIcon={<IconUser />}
                  >
                    {t`Aberto por`}
                  </Dropdown.ActionItem>
                )}
                {dateFilters.map(({ key, page, title }) => (
                  <Dropdown.ActionItem
                    key={key}
                    page={page}
                    hasSubmenu
                    description={
                      key === 'dueRange' && filters.includeNoDueDate
                        ? [t`Sem vencimento`, dateLabel(filters.dueRange)]
                            .filter(Boolean)
                            .join(' + ')
                        : dateLabel(filters[key])
                    }
                    startIcon={<IconCalendar />}
                  >
                    {title}
                  </Dropdown.ActionItem>
                ))}
                <Dropdown.ActionItem
                  page="assignees"
                  hasSubmenu
                  description={
                    assigneeCount ? String(assigneeCount) : undefined
                  }
                  startIcon={<IconUser />}
                >
                  {t`Responsáveis`}
                </Dropdown.ActionItem>
                {!isMine && (
                  <Dropdown.OptionItem
                    selected={Boolean(filters.assignedToMe)}
                    startIcon={<IconUser />}
                    closeOnSelect
                    onSelect={() =>
                      onFiltersChange({
                        ...filters,
                        assignedToMe: !filters.assignedToMe,
                        includeUnassigned: false,
                      })
                    }
                  >
                    {t`Atribuídos a mim`}
                  </Dropdown.OptionItem>
                )}
              </Dropdown.Section>
              {hasFilters && (
                <>
                  <Dropdown.Separator />
                  <Dropdown.ActionItem onClick={() => onFiltersChange({})}>
                    {t`Clear filters`}
                  </Dropdown.ActionItem>
                </>
              )}
            </Dropdown.Page>
            {!isMine && (
              <Dropdown.Page id="requesters" type="picker">
                <RequesterFilter
                  filters={filters}
                  onFiltersChange={onFiltersChange}
                />
              </Dropdown.Page>
            )}
            {dateFilters.map(({ key, page, title }) => (
              <Dropdown.Page key={key} id={page} type="picker">
                <DateRangeFilter
                  title={title}
                  range={filters[key]}
                  includeNoDueDate={
                    key === 'dueRange'
                      ? (filters.includeNoDueDate ?? false)
                      : undefined
                  }
                  onChange={(range, includeNoDueDate) =>
                    onFiltersChange(
                      key === 'dueRange'
                        ? { ...filters, dueRange: range, includeNoDueDate }
                        : { ...filters, openingRange: range },
                    )
                  }
                />
              </Dropdown.Page>
            ))}
            <Dropdown.Page id="assignees" type="picker">
              <AssigneeFilter
                isMine={isMine}
                filters={filters}
                onFiltersChange={onFiltersChange}
              />
            </Dropdown.Page>
            <Dropdown.Page id="status">
              <MultiSelectFilter<SupportTicketStatus>
                title={statusLabel}
                defaultLabel={
                  isMine ? t`All` : t`Chamados em aberto e resolvidos`
                }
                options={(
                  Object.keys(statusLabels) as SupportTicketStatus[]
                ).map((id) => ({ id, name: statusLabels[id] }))}
                selectedIds={selectedStatuses}
                onChange={(statuses) =>
                  onFiltersChange({ ...filters, statuses })
                }
              />
            </Dropdown.Page>
            <Dropdown.Page id="sector">
              <MultiSelectFilter
                title={sectorLabel}
                defaultLabel={t`Todos os setores`}
                options={destinations}
                selectedIds={selectedSectorIds}
                onChange={(sectorIds) =>
                  onFiltersChange({ ...filters, sectorIds })
                }
              />
            </Dropdown.Page>
          </ViewMenu>
          <ViewMenu label={sortLabel} active={Boolean(sort)}>
            {sortGroups.map(({ label, values: [asc, desc] }) => (
              <Dropdown.Section key={label} label={label}>
                <Dropdown.OptionItem
                  selected={sort === asc}
                  onSelect={() => onSortChange(asc)}
                >
                  {ascending}
                </Dropdown.OptionItem>
                <Dropdown.OptionItem
                  selected={(sort ?? 'UPDATED_DESC') === desc}
                  onSelect={() =>
                    onSortChange(desc === 'UPDATED_DESC' ? undefined : desc)
                  }
                >
                  {descending}
                </Dropdown.OptionItem>
              </Dropdown.Section>
            ))}
          </ViewMenu>
          <ViewMenu label={optionsLabel} defaultPage="options" multiple>
            <Dropdown.Page id="options">
              <Dropdown.Section>
                <Dropdown.ActionItem
                  page="layout"
                  startIcon={<ViewIcon />}
                  description={currentLayoutLabel}
                  descriptionPlacement="end"
                >
                  {layoutLabel}
                </Dropdown.ActionItem>
              </Dropdown.Section>
              <Dropdown.Separator />
              <Dropdown.Section
                label={viewType === ViewType.KANBAN ? t`Fields` : t`Columns`}
              >
                <Dropdown.OptionItem selected disabled>
                  {subjectLabel}
                </Dropdown.OptionItem>
                {visibleColumns
                  .filter(
                    ({ key }) =>
                      viewType !== ViewType.KANBAN || key !== 'status',
                  )
                  .map(({ key, label }) => (
                    <Dropdown.OptionItem
                      key={key}
                      selected={columns[key]}
                      onSelect={() =>
                        onColumnsChange({ ...columns, [key]: !columns[key] })
                      }
                    >
                      {label}
                    </Dropdown.OptionItem>
                  ))}
              </Dropdown.Section>
            </Dropdown.Page>
            <Dropdown.Page id="layout">
              <Dropdown.Header>
                <Dropdown.Back aria-label={t`Back`}>
                  {layoutLabel}
                </Dropdown.Back>
              </Dropdown.Header>
              <Dropdown.Section label={layoutLabel}>
                <Dropdown.SelectionGroup value={viewType} closeOnSelect>
                  {SUPPORT_TICKET_VIEW_TYPES.map((option) => {
                    const OptionIcon = viewTypeIconMapping(option);

                    return (
                      <Dropdown.OptionItem
                        key={option}
                        value={option}
                        startIcon={<OptionIcon />}
                        onSelect={() => onViewTypeChange(option)}
                      >
                        {t(getViewTypeLabel(option))}
                      </Dropdown.OptionItem>
                    );
                  })}
                </Dropdown.SelectionGroup>
              </Dropdown.Section>
            </Dropdown.Page>
          </ViewMenu>
        </>
      }
    />
  );
};
