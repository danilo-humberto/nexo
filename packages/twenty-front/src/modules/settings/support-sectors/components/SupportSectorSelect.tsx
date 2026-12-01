import { Select } from '@/ui/input/components/Select';
import { useLingui } from '@lingui/react/macro';

type SupportSectorSelectProps = {
  instanceId: string;
  sectors: ReadonlyArray<{ id: string; name: string; isActive: boolean }>;
  sectorId?: string;
  onChange: (sectorId: string) => void;
  disabled?: boolean;
};

export const SupportSectorSelect = ({
  instanceId,
  sectors,
  sectorId,
  onChange,
  disabled,
}: SupportSectorSelectProps) => {
  const { t } = useLingui();

  return (
    <Select
      dropdownId={instanceId}
      pinnedOption={{ label: t`Sem setor`, value: '' }}
      options={sectors
        .filter((sector) => sector.isActive || sector.id === sectorId)
        .map((sector) => ({
          label: sector.isActive ? sector.name : t`${sector.name} (inativo)`,
          value: sector.id,
        }))}
      value={sectorId ?? ''}
      onChange={onChange}
      disabled={disabled}
      withSearchInput
      fullWidth
    />
  );
};
