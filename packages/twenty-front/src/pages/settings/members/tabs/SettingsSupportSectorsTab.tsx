import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { gql, type TypedDocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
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
        if ((draft === null && toolDraft === null) || saving) return;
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
  const [openCrmSectorIds, setOpenCrmSectorIds] = useState<string[]>([]);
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
                {sector.isActive && (
                  <details
                    onToggle={(event) => {
                      const isOpen = event.currentTarget.open;
                      setOpenCrmSectorIds((current) =>
                        isOpen
                          ? [...current, sector.id]
                          : current.filter((id) => id !== sector.id),
                      );
                    }}
                  >
                    <summary>{t`Configurar acesso ao CRM`}</summary>
                    {openCrmSectorIds.includes(sector.id) && (
                      <SectorCrmObjectsForm sectorId={sector.id} />
                    )}
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section.Root>
    </>
  );
};
