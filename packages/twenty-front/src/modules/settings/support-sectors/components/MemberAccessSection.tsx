import { gql, type TypedDocumentNode } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import { Button } from 'twenty-ui/primitives/input';
import { Dialog } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';

type Access = {
  active: boolean;
  name: string;
  pendingCount: number;
  sectorId: string | null;
  candidates: Array<{ id: string; name: string }>;
};

const accessQuery: TypedDocumentNode<
  { supportMemberAccess: Access },
  { userId: string }
> = gql`
  query SupportMemberAccess($userId: UUID!) {
    supportMemberAccess(userId: $userId) {
      active
      name
      pendingCount
      sectorId
      candidates {
        id
        name
      }
    }
  }
`;

const changeAccess: TypedDocumentNode<
  { setSupportMemberActive: boolean },
  {
    userId: string;
    active: boolean;
    expectedPendingCount: number;
    expectedSectorId: string | null;
    transferTo: string | null;
  }
> = gql`
  mutation SetSupportMemberActive(
    $userId: UUID!
    $active: Boolean!
    $expectedPendingCount: Int!
    $expectedSectorId: UUID
    $transferTo: UUID
  ) {
    setSupportMemberActive(
      userId: $userId
      active: $active
      expectedPendingCount: $expectedPendingCount
      expectedSectorId: $expectedSectorId
      transferTo: $transferTo
    )
  }
`;

export const MemberAccessSection = ({ userId }: { userId: string }) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { data, refetch, error, loading } = useQuery(accessQuery, {
    variables: { userId },
    fetchPolicy: 'network-only',
  });
  const [change, { loading: saving }] = useMutation(changeAccess);
  const [target, setTarget] = useState<Access | null>(null);
  const [choice, setChoice] = useState('');
  const [failed, setFailed] = useState(false);
  const member = data?.supportMemberAccess;

  const open = async () => {
    setChoice('');
    setFailed(false);
    try {
      const result = await refetch();
      if (result.data) setTarget(result.data.supportMemberAccess);
    } catch {
      enqueueToast({
        status: 'error',
        children: t`Não foi possível consultar as pendências.`,
      });
    }
  };

  const confirm = async () => {
    if (!target || saving) return;
    try {
      await change({
        variables: {
          userId,
          active: !target.active,
          expectedPendingCount: target.pendingCount,
          expectedSectorId: target.sectorId,
          transferTo: choice && choice !== 'remove' ? choice : null,
        },
      });
      setTarget(null);
      enqueueToast({
        status: 'success',
        children: target.active ? t`Usuário desativado` : t`Usuário reativado`,
      });
    } catch {
      setFailed(true);
    } finally {
      void refetch().catch(() => undefined);
    }
  };

  return (
    <Section.Root>
      <Section.Header title={t`Acesso ao espaço de trabalho`} />
      {error && <p role="alert">{t`Não foi possível consultar o acesso.`}</p>}
      {member && (
        <Button
          variant="outline"
          color={member.active ? 'danger' : 'accent'}
          disabled={loading || saving}
          onClick={() => void open()}
        >
          {member.active ? t`Desativar usuário` : t`Reativar usuário`}
        </Button>
      )}
      {target && (
        <Dialog.Root
          open
          disablePointerDismissal
          onOpenChange={(value) => {
            if (!value && !saving) setTarget(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Viewport>
              <Dialog.Popup size="sm">
                <Dialog.Header>
                  <Dialog.Title>
                    {target.active ? t`Desativar usuário` : t`Reativar usuário`}
                  </Dialog.Title>
                  <Dialog.Description>
                    <strong>{target.name}</strong>
                    <br />
                    {target.active
                      ? t`O usuário perderá o acesso e deixará de receber notificações de chamados. O setor e o histórico serão mantidos.`
                      : t`O usuário poderá entrar novamente com o mesmo setor. Os chamados anteriores não serão reatribuídos.`}
                  </Dialog.Description>
                </Dialog.Header>
                {target.active && (
                  <Dialog.Body>
                    <strong>
                      {t`Chamados pendentes como responsável`}
                      {' · '}
                      {target.pendingCount}
                    </strong>
                    {target.pendingCount > 0 && (
                      <>
                        <select
                          aria-label={t`Destino dos chamados`}
                          style={{
                            width: '100%',
                            padding: 8,
                            borderRadius: 6,
                            background: themeCssVariables.background.secondary,
                            color: themeCssVariables.font.color.primary,
                          }}
                          value={choice}
                          disabled={saving || failed}
                          onChange={(event) => setChoice(event.target.value)}
                        >
                          <option
                            value=""
                            disabled
                          >{t`Escolha o destino dos chamados`}</option>
                          <option value="remove">{t`Remover este responsável sem substituir`}</option>
                          {target.candidates.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                              {t`Transferir para`} {candidate.name}
                            </option>
                          ))}
                        </select>
                        <p>{t`Os demais responsáveis serão mantidos. Sem substituto, chamados sem outro responsável ficarão na fila do setor.`}</p>
                      </>
                    )}
                  </Dialog.Body>
                )}
                {failed && (
                  <Dialog.Body>
                    <span role="alert">{t`Não foi possível alterar o acesso. Cancele e confira as pendências e o setor antes de tentar novamente.`}</span>
                  </Dialog.Body>
                )}
                <Dialog.Footer>
                  <Button
                    variant="outline"
                    disabled={saving}
                    onClick={() => setTarget(null)}
                  >{t`Cancelar`}</Button>
                  <Button
                    variant="solid"
                    color={target.active ? 'danger' : 'accent'}
                    disabled={
                      saving ||
                      failed ||
                      (target.active && target.pendingCount > 0 && !choice)
                    }
                    onClick={() => void confirm()}
                  >
                    {target.active ? t`Desativar` : t`Reativar`}
                  </Button>
                </Dialog.Footer>
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </Section.Root>
  );
};
