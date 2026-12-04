import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { gql, type TypedDocumentNode } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { useId, useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import { Button, Checkbox } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';
import {
  CreateSupportSectorDocument,
  GetSupportSectorsDocument,
  type GetSupportSectorsQuery,
} from '~/generated-metadata/graphql';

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

type SettingsSupportSectorsTabProps = {
  sectors: NonNullable<GetSupportSectorsQuery['supportSectors']>;
};

export const SettingsSupportSectorsTab = ({
  sectors,
}: SettingsSupportSectorsTabProps) => {
  const { t } = useLingui();
  const checkboxLabelId = useId();
  const { enqueueToast } = useToast();
  const [name, setName] = useState('');
  const [acceptsExternalRequests, setAcceptsExternalRequests] = useState(false);
  const [createSector, { loading }] = useMutation(CreateSupportSectorDocument);
  const [setExternalIntake, { loading: updating }] = useMutation(
    SET_SUPPORT_SECTOR_EXTERNAL_INTAKE,
    { context: { skipRetry: true } },
  );

  return (
    <>
      <Section.Root>
        <Section.Header title={t`Cadastrar setor`} />
        <StyledForm
          onSubmit={async (event) => {
            event.preventDefault();
            if (!name.trim() || loading) {
              return;
            }
            try {
              await createSector({
                variables: { name: name.trim(), acceptsExternalRequests },
                refetchQueries: [GetSupportSectorsDocument],
                awaitRefetchQueries: true,
              });
              setName('');
              setAcceptsExternalRequests(false);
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
              onCheckedChange={(checked) => setAcceptsExternalRequests(checked)}
            />
            <span id={checkboxLabelId}>{t`Aceitar chamados externos`}</span>
          </StyledCheckboxRow>
          <Button
            type="submit"
            variant="solid"
            color="accent"
            disabled={loading || !name.trim()}
          >{t`Cadastrar`}</Button>
        </StyledForm>
      </Section.Root>
      <Section.Root>
        <Section.Header title={t`Setores cadastrados`} />
        {sectors.length === 0 ? (
          <p>{t`Nenhum setor cadastrado.`}</p>
        ) : (
          <ul>
            {sectors.map((sector) => (
              <li key={sector.id}>
                {sector.name} · {sector.isActive ? t`Ativo` : t`Inativo`} ·{' '}
                <StyledCheckboxRow>
                  <Checkbox
                    aria-label={t`Aceitar chamados externos em ${sector.name}`}
                    checked={sector.acceptsExternalRequests}
                    disabled={!sector.isActive || updating}
                    onCheckedChange={async (checked) => {
                      try {
                        await setExternalIntake({
                          variables: {
                            sectorId: sector.id,
                            acceptsExternalRequests: checked,
                          },
                          refetchQueries: [GetSupportSectorsDocument],
                          awaitRefetchQueries: true,
                        });
                      } catch {
                        enqueueToast({
                          status: 'error',
                          children: t`Não foi possível atualizar o setor.`,
                        });
                      }
                    }}
                  />
                  <span>{t`Aceitar chamados externos`}</span>
                </StyledCheckboxRow>
              </li>
            ))}
          </ul>
        )}
      </Section.Root>
    </>
  );
};
