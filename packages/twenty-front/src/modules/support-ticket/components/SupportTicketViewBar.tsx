import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { type ReactNode, useId } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconCircleDot, IconInbox, IconUser } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { type SupportTicketColumns } from '@/support-ticket/components/SupportTicketTable';
import {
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

export type SupportTicketFilters = {
  status?: SupportTicketStatus;
  sectorId?: string;
  assignedToMe?: boolean;
};

type SupportTicketViewBarProps = {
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

export const SupportTicketViewBar = ({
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
  const { t } = useLingui();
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
  const activeStatusLabel = filters.status && statusLabels[filters.status];
  const activeSectorLabel = destinations.find(
    ({ id }) => id === filters.sectorId,
  )?.name;
  const hasFilters = Boolean(
    filters.status || filters.sectorId || filters.assignedToMe,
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
                  <Dropdown.OptionItem
                    selected={Boolean(filters.assignedToMe)}
                    startIcon={<IconUser />}
                    closeOnSelect
                    onSelect={() =>
                      onFiltersChange({
                        ...filters,
                        assignedToMe: !filters.assignedToMe,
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
            <Dropdown.Page id="status">
              <Dropdown.Header>
                <Dropdown.Back>{t`Back`}</Dropdown.Back>
                <Dropdown.Title>{statusLabel}</Dropdown.Title>
              </Dropdown.Header>
              <Dropdown.Section>
                <Dropdown.OptionItem
                  selected={!filters.status}
                  closeOnSelect
                  onSelect={() =>
                    onFiltersChange({ ...filters, status: undefined })
                  }
                >
                  {isMine ? t`All` : t`Chamados em aberto e resolvidos`}
                </Dropdown.OptionItem>
                {Object.entries(statusLabels).map(([status, label]) => (
                  <Dropdown.OptionItem
                    key={status}
                    selected={status === filters.status}
                    closeOnSelect
                    onSelect={() =>
                      onFiltersChange({
                        ...filters,
                        status: status as SupportTicketStatus,
                      })
                    }
                  >
                    {label}
                  </Dropdown.OptionItem>
                ))}
              </Dropdown.Section>
            </Dropdown.Page>
            <Dropdown.Page id="sector">
              <Dropdown.Header>
                <Dropdown.Back>{t`Back`}</Dropdown.Back>
                <Dropdown.Title>{sectorLabel}</Dropdown.Title>
              </Dropdown.Header>
              <Dropdown.Section>
                <Dropdown.OptionItem
                  selected={!filters.sectorId}
                  closeOnSelect
                  onSelect={() =>
                    onFiltersChange({ ...filters, sectorId: undefined })
                  }
                >
                  {t`Todos os setores`}
                </Dropdown.OptionItem>
                {destinations.map(({ id, name }) => (
                  <Dropdown.OptionItem
                    key={id}
                    selected={id === filters.sectorId}
                    closeOnSelect
                    onSelect={() =>
                      onFiltersChange({ ...filters, sectorId: id })
                    }
                  >
                    {name}
                  </Dropdown.OptionItem>
                ))}
              </Dropdown.Section>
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
