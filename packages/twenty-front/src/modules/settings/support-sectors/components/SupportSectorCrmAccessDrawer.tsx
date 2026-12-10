import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { SettingsTextInput } from '@/ui/input/components/SettingsTextInput';
import { gql, type TypedDocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { type RefObject, useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import { IconButton } from 'twenty-ui/components/input';
import { IconSearch, IconX } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { Tabs } from 'twenty-ui/primitives/navigation';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { normalizeSearchText } from 'twenty-ui/utilities';

import styles from './SupportSectorCrmAccessDrawer.module.css';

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

type SupportSectorCrmAccessDrawerProps = {
  sectorId: string;
  sectorName: string;
  triggerRef: RefObject<HTMLElement | null>;
  onClose: () => void;
};

const updateSelection = (ids: string[], id: string, checked: boolean) =>
  checked
    ? [...new Set([...ids, id])]
    : ids.filter((selectedId) => selectedId !== id);

export const SupportSectorCrmAccessDrawer = ({
  sectorId,
  sectorName,
  triggerRef,
  onClose,
}: SupportSectorCrmAccessDrawerProps) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { objectMetadataItems } = useObjectMetadataItems();
  const { data, error, loading } = useQuery(GET_SECTOR_CRM_OBJECTS, {
    variables: { sectorId },
    fetchPolicy: 'network-only',
  });
  const [save, { loading: saving }] = useMutation(SET_SECTOR_CRM_OBJECTS);
  const [objectDraft, setObjectDraft] = useState<string[] | null>(null);
  const [toolDraft, setToolDraft] = useState<string[] | null>(null);
  const [search, setSearch] = useState('');

  const configuration = data?.supportSectorCrmConfiguration;
  const selected = objectDraft ?? configuration?.objectIds ?? [];
  const tools = toolDraft ?? configuration?.tools ?? [];
  const canSave =
    !!configuration &&
    !error &&
    !loading &&
    !saving &&
    (objectDraft !== null || toolDraft !== null);
  const normalizedSearch = normalizeSearchText(search.trim());
  const visibleObjects = objectMetadataItems.filter(
    (object) =>
      object.isActive &&
      (normalizeSearchText(object.labelPlural).includes(normalizedSearch) ||
        normalizeSearchText(object.labelSingular).includes(normalizedSearch)),
  );
  const toolOptions = [
    { id: 'workflow', label: t`Workflows` },
    { id: 'dashboard', label: t`Painéis e páginas` },
    { id: 'agent', label: t`Agentes e chat` },
  ];

  return (
    <Dialog.Root
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && !saving) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Viewport className={styles.viewport}>
          <Dialog.Popup className={styles.drawer} finalFocus={triggerRef}>
            <Dialog.Header className={styles.header}>
              <div className={styles.heading}>
                <Dialog.Description className={styles.sectorName}>
                  {sectorName}
                </Dialog.Description>
                <Dialog.Title
                  className={styles.title}
                >{t`Acesso ao CRM`}</Dialog.Title>
              </div>
              <Dialog.Close
                render={
                  <IconButton
                    aria-label={t`Fechar`}
                    disabled={saving}
                    variant="ghost"
                  >
                    <IconX />
                  </IconButton>
                }
              />
            </Dialog.Header>
            <form
              className={styles.form}
              onSubmit={async (event) => {
                event.preventDefault();
                if (!canSave) {
                  return;
                }
                try {
                  await save({
                    variables: { sectorId, objectIds: selected, tools },
                  });
                  enqueueToast({
                    status: 'success',
                    children: t`Acesso ao CRM salvo.`,
                  });
                  onClose();
                } catch {
                  enqueueToast({
                    status: 'error',
                    children: t`Não foi possível salvar o acesso ao CRM.`,
                  });
                }
              }}
            >
              <Tabs.Root defaultValue="objects" className={styles.tabs}>
                <Tabs.List
                  className={styles.tabList}
                  aria-label={t`Acesso ao CRM`}
                >
                  <Tabs.Tab value="objects">{t`Objetos`}</Tabs.Tab>
                  <Tabs.Tab value="tools">{t`Ferramentas`}</Tabs.Tab>
                  <Tabs.Indicator />
                </Tabs.List>
                {error ? (
                  <p
                    className={styles.feedback}
                    role="alert"
                  >{t`Não foi possível carregar o acesso ao CRM.`}</p>
                ) : !configuration ? (
                  <p
                    className={styles.feedback}
                    role="status"
                  >{t`Carregando acesso ao CRM…`}</p>
                ) : (
                  <>
                    <Tabs.Panel value="objects" className={styles.panel}>
                      <div className={styles.search}>
                        <SettingsTextInput
                          instanceId={`support-sector-crm-object-search-${sectorId}`}
                          aria-label={t`Buscar objeto`}
                          placeholder={t`Buscar objeto`}
                          LeftIcon={IconSearch}
                          value={search}
                          onChange={setSearch}
                          inputProps={{
                            type: 'search',
                            onKeyDown: (event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                              }
                            },
                          }}
                          fullWidth
                        />
                        <p className={styles.selection} role="status">
                          {t`Objetos selecionados: ${selected.length}`}
                        </p>
                      </div>
                      <div className={styles.options}>
                        {visibleObjects.length === 0 ? (
                          <p
                            className={styles.selection}
                            role="status"
                          >{t`Nenhum objeto encontrado.`}</p>
                        ) : (
                          <fieldset
                            className={styles.fieldset}
                            aria-label={t`Objetos do CRM liberados`}
                            disabled={saving}
                          >
                            {visibleObjects.map((object) => (
                              <label className={styles.option} key={object.id}>
                                <input
                                  type="checkbox"
                                  checked={selected.includes(object.id)}
                                  onChange={(event) => {
                                    const checked = event.currentTarget.checked;
                                    setObjectDraft((draft) =>
                                      updateSelection(
                                        draft ?? configuration.objectIds,
                                        object.id,
                                        checked,
                                      ),
                                    );
                                  }}
                                />
                                {object.labelPlural}
                              </label>
                            ))}
                          </fieldset>
                        )}
                      </div>
                    </Tabs.Panel>
                    <Tabs.Panel value="tools" className={styles.panel}>
                      <div className={styles.options}>
                        <fieldset
                          className={styles.fieldset}
                          aria-label={t`Ferramentas do CRM liberadas`}
                          disabled={saving}
                        >
                          {toolOptions.map((tool) => (
                            <label className={styles.option} key={tool.id}>
                              <input
                                type="checkbox"
                                checked={tools.includes(tool.id)}
                                onChange={(event) => {
                                  const checked = event.currentTarget.checked;
                                  setToolDraft((draft) =>
                                    updateSelection(
                                      draft ?? configuration.tools,
                                      tool.id,
                                      checked,
                                    ),
                                  );
                                }}
                              />
                              {tool.label}
                            </label>
                          ))}
                        </fieldset>
                      </div>
                    </Tabs.Panel>
                  </>
                )}
              </Tabs.Root>
              <Dialog.Footer className={styles.footer}>
                <Dialog.Close
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                    >{t`Cancelar`}</Button>
                  }
                />
                <Button
                  type="submit"
                  variant="solid"
                  color="accent"
                  loading={saving}
                  disabled={!canSave}
                >
                  {t`Salvar acesso ao CRM`}
                </Button>
              </Dialog.Footer>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
