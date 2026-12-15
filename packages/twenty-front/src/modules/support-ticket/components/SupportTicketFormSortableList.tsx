import { DragDropProvider } from '@dnd-kit/react';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import { IconGripVertical } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledRow = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;
  border-radius: 8px;
  background: ${themeCssVariables.background.secondary};
  &[data-field='true'] {
    border: 1px solid ${themeCssVariables.border.color.medium};
    &:hover {
      border-color: ${themeCssVariables.border.color.strong};
    }
    &[data-selected='true'] {
      background: rgba(64, 120, 255, 0.12);
      border-color: #508aff;
      color: #649aff;
    }
  }
  > label {
    flex: 1;
  }
`;
const StyledHandle = styled.button`
  display: grid;
  place-items: center;
  cursor: grab;
  touch-action: none;
  padding: 8px 5px;
  color: ${themeCssVariables.font.color.secondary};
  background: transparent;
  border: none;
`;

type RowProps = {
  id: string;
  index: number;
  label: string;
  disabled: boolean;
  selected?: boolean;
  children: ReactNode;
};

const SortableRow = ({
  id,
  index,
  label,
  disabled,
  selected,
  children,
}: RowProps) => {
  const { t } = useLingui();
  const { ref, handleRef } = useSortable({ id, index, disabled });
  return (
    <StyledRow
      ref={ref}
      data-field={selected !== undefined}
      data-selected={selected}
    >
      <StyledHandle
        type="button"
        ref={handleRef}
        disabled={disabled}
        aria-label={t`Reordenar ${label}`}
      >
        <IconGripVertical size={16} />
      </StyledHandle>
      {children}
    </StyledRow>
  );
};

export const SupportTicketFormSortableList = <
  T extends { id: string; label: string },
>({
  items,
  selectedId,
  disabled,
  onReorder,
  children,
}: {
  items: T[];
  selectedId?: string;
  disabled: boolean;
  onReorder: (items: T[]) => void;
  children: (item: T, index: number) => ReactNode;
}) => (
  <DragDropProvider
    onDragEnd={({ operation, canceled }) => {
      const { source } = operation;
      if (
        disabled ||
        canceled ||
        !isSortable(source) ||
        source.initialIndex === source.index
      )
        return;
      const ordered = [...items];
      const [item] = ordered.splice(source.initialIndex, 1);
      if (item) {
        ordered.splice(source.index, 0, item);
        onReorder(ordered);
      }
    }}
  >
    {items.map((item, index) => (
      <SortableRow
        key={item.id}
        id={item.id}
        index={index}
        label={item.label || String(index + 1)}
        disabled={disabled}
        selected={selectedId === undefined ? undefined : item.id === selectedId}
      >
        {children(item, index)}
      </SortableRow>
    ))}
  </DragDropProvider>
);
