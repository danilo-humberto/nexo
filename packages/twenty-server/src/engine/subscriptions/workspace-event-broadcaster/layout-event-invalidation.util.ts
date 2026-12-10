import { type EventStreamMetadataEvent } from 'src/engine/subscriptions/types/event-stream-metadata-event.type';

const SECTOR_SCOPED_COLLECTION_BY_ENTITY: ReadonlyMap<string, string> = new Map(
  [
    ['pageLayout', 'pageLayout'],
    ['pageLayoutTab', 'pageLayout'],
    ['pageLayoutWidget', 'pageLayout'],
    ['navigationMenuItem', 'navigationMenuItem'],
  ],
);

export const isSectorScopedMetadataEvent = (metadataName: string): boolean =>
  SECTOR_SCOPED_COLLECTION_BY_ENTITY.has(metadataName);

export const invalidateSectorScopedMetadataEvents = (
  events: EventStreamMetadataEvent[],
): EventStreamMetadataEvent[] => {
  const changedCollections = new Set<string>();
  const visibleEvents: EventStreamMetadataEvent[] = [];

  for (const event of events) {
    const collection = SECTOR_SCOPED_COLLECTION_BY_ENTITY.get(
      event.metadataName,
    );

    if (collection !== undefined) {
      changedCollections.add(collection);
    } else {
      visibleEvents.push(event);
    }
  }

  return [
    ...visibleEvents,
    // Metadata records always have an ID. The empty ID invalidates the collection.
    ...Array.from(changedCollections, (metadataName) => ({
      metadataName,
      type: 'updated' as const,
      recordId: '',
      properties: {},
    })),
  ];
};
