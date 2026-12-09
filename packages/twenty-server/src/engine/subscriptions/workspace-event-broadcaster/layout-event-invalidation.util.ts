import { type EventStreamMetadataEvent } from 'src/engine/subscriptions/types/event-stream-metadata-event.type';

export const LAYOUT_EVENT_ENTITIES: ReadonlySet<string> = new Set([
  'pageLayout',
  'pageLayoutTab',
  'pageLayoutWidget',
]);

export const invalidateLayoutEvents = (
  events: EventStreamMetadataEvent[],
): EventStreamMetadataEvent[] => {
  if (!events.some((event) => LAYOUT_EVENT_ENTITIES.has(event.metadataName))) {
    return events;
  }

  return [
    ...events.filter((event) => !LAYOUT_EVENT_ENTITIES.has(event.metadataName)),
    // Metadata records always have an ID. The empty ID invalidates the collection.
    {
      metadataName: 'pageLayout',
      type: 'updated',
      recordId: '',
      properties: {},
    },
  ];
};
