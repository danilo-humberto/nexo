import { invalidateLayoutEvents } from './layout-event-invalidation.util';

describe('layout collection invalidation', () => {
  it('coalesces layout events without exposing record IDs, hashes or snapshots', () => {
    const otherEvent = {
      metadataName: 'agent',
      type: 'updated' as const,
      recordId: 'agent-id',
      properties: {},
    };

    expect(
      invalidateLayoutEvents([
        {
          metadataName: 'pageLayoutWidget',
          type: 'updated',
          recordId: 'widget-id',
          updatedCollectionHash: 'layout-hash',
          properties: {
            before: { pageLayoutTabId: 'previous-tab' },
            after: { pageLayoutTabId: 'current-tab' },
          },
        },
        {
          metadataName: 'pageLayoutTab',
          type: 'deleted',
          recordId: 'tab-id',
          properties: { before: { pageLayoutId: 'layout-id' } },
        },
        otherEvent,
      ]),
    ).toEqual([
      otherEvent,
      {
        metadataName: 'pageLayout',
        type: 'updated',
        recordId: '',
        properties: {},
      },
    ]);
  });

  it('leaves an empty batch unchanged', () => {
    expect(invalidateLayoutEvents([])).toEqual([]);
  });
});
