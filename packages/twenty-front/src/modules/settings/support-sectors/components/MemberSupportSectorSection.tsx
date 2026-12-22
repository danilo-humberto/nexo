import { currentUserState } from '@/auth/states/currentUserState';
import { MemberAccessSection } from '@/settings/support-sectors/components/MemberAccessSection';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { SupportSectorSelect } from '@/settings/support-sectors/components/SupportSectorSelect';
import { useSupportSectors } from '@/settings/support-sectors/hooks/useSupportSectors';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { Section } from 'twenty-ui/components/layout';
import {
  AssignSupportSectorDocument,
  GetSupportSectorMembershipsDocument,
} from '~/generated-metadata/graphql';

export const MemberSupportSectorSection = ({ userId }: { userId: string }) => {
  const { t } = useLingui();
  const currentUser = useAtomStateValue(currentUserState);
  const { enqueueToast } = useToast();
  const { sectors } = useSupportSectors();
  const { data, error, loading } = useQuery(
    GetSupportSectorMembershipsDocument,
    {
      variables: { userIds: [userId] },
      skip: !isDefined(sectors),
    },
  );
  const [assignSector, { loading: saving }] = useMutation(
    AssignSupportSectorDocument,
  );
  const membership = data?.supportSectorMemberships[0];

  if (!isDefined(sectors)) {
    return null;
  }

  return (
    <>
      <Section.Root>
        <Section.Header title={t`Setor`} />
        {loading && <p role="status">{t`Carregando setor…`}</p>}
        {error && <p role="alert">{t`Não foi possível carregar o setor.`}</p>}
        {membership && (
          <SupportSectorSelect
            instanceId={`member-sector-${userId}`}
            sectors={sectors}
            sectorId={membership.supportSectorId ?? ''}
            disabled={saving}
            onChange={async (sectorId) => {
              try {
                await assignSector({
                  variables: { userId, sectorId: sectorId || null },
                  refetchQueries: [GetSupportSectorMembershipsDocument],
                  awaitRefetchQueries: true,
                });
                enqueueToast({
                  status: 'success',
                  children: t`Setor atualizado`,
                });
              } catch {
                enqueueToast({
                  status: 'error',
                  children: t`Não foi possível salvar o setor.`,
                });
              }
            }}
          />
        )}
      </Section.Root>
      {membership && currentUser?.id && currentUser.id !== userId && (
        <MemberAccessSection key={userId} userId={userId} />
      )}
    </>
  );
};
