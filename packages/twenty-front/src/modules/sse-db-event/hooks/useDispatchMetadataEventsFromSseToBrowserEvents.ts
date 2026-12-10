import { useApolloClient } from '@apollo/client/react';
import { useLoadStaleMetadataEntities } from '@/metadata-store/hooks/useLoadStaleMetadataEntities';
import { FIND_ALL_STANDALONE_PAGE_LAYOUTS } from '@/page-layout/graphql/queries/findAllStandalonePageLayouts';
import { type BroadcastEntityName } from '@/browser-event/types/BroadcastEntityName';
import { dispatchMetadataOperationBrowserEvent } from '@/browser-event/utils/dispatchMetadataOperationBrowserEvent';
import { createSerialTaskQueuesByKey } from '@/sse-db-event/utils/createSerialTaskQueuesByKey';
import { turnSseMetadataEventsToMetadataOperationBrowserEvents } from '@/sse-db-event/utils/turnSseMetadataEventsToMetadataOperationBrowserEvents';
import { useCallback, useMemo } from 'react';
import {
  FindOnePageLayoutDocument,
  type MetadataEvent,
} from '~/generated-metadata/graphql';

const groupSseMetadataEventsByEntityName = (
  sseMetadataEvents: MetadataEvent[],
): Map<BroadcastEntityName, MetadataEvent[]> => {
  const eventsByEntityName = new Map<BroadcastEntityName, MetadataEvent[]>();

  for (const event of sseMetadataEvents) {
    const entityName = event.metadataName as BroadcastEntityName;

    const existing = eventsByEntityName.get(entityName) ?? [];

    eventsByEntityName.set(entityName, [...existing, event]);
  }

  return eventsByEntityName;
};

export const useDispatchMetadataEventsFromSseToBrowserEvents = <
  T extends Record<string, unknown>,
>() => {
  const client = useApolloClient();
  const { loadStaleMetadataEntities } = useLoadStaleMetadataEntities();
  const reloadQueues = useMemo(() => createSerialTaskQueuesByKey(), []);

  const dispatchMetadataEventsFromSseToBrowserEvents = useCallback(
    (metadataEvents: MetadataEvent[]) => {
      const layoutInvalidated = (event: MetadataEvent) =>
        event.metadataName === 'pageLayout' && event.recordId === '';
      const navigationInvalidated = (event: MetadataEvent) =>
        event.metadataName === 'navigationMenuItem' && event.recordId === '';

      if (metadataEvents.some(layoutInvalidated)) {
        void reloadQueues
          .enqueue({
            key: 'pageLayouts',
            task: async () => {
              const results = await Promise.allSettled([
                loadStaleMetadataEntities(['pageLayouts']),
                client.refetchQueries({
                  include: [
                    FIND_ALL_STANDALONE_PAGE_LAYOUTS,
                    FindOnePageLayoutDocument,
                  ],
                }),
              ]);
              for (const result of results) {
                if (result.status === 'rejected') {
                  console.error('Could not reload page layouts', result.reason);
                }
              }
            },
          })
          .catch((error: unknown) => {
            console.error('Could not reload page layouts', error);
          });
      }

      if (metadataEvents.some(navigationInvalidated)) {
        void reloadQueues
          .enqueue({
            key: 'navigationMenuItems',
            task: () => loadStaleMetadataEntities(['navigationMenuItems']),
          })
          .catch((error: unknown) => {
            console.error('Could not reload navigation menu items', error);
          });
      }

      const eventsByEntityName = groupSseMetadataEventsByEntityName(
        metadataEvents.filter(
          (event) => !layoutInvalidated(event) && !navigationInvalidated(event),
        ),
      );

      for (const [metadataName, events] of eventsByEntityName) {
        const metadataOperationBrowserEvents =
          turnSseMetadataEventsToMetadataOperationBrowserEvents<T>({
            metadataName,
            sseMetadataEvents: events,
          });

        for (const browserEvent of metadataOperationBrowserEvents) {
          dispatchMetadataOperationBrowserEvent(browserEvent);
        }
      }
    },
    [client, loadStaleMetadataEntities, reloadQueues],
  );

  return { dispatchMetadataEventsFromSseToBrowserEvents };
};
