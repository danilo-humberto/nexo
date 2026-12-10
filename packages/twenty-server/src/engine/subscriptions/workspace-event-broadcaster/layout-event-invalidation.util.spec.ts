import { invalidateSectorScopedMetadataEvents } from './layout-event-invalidation.util';

describe('sector-scoped collection invalidation', () => {
  it('coalesces layout events without exposing record IDs, hashes or snapshots', () => {
    const otherEvent = {
      metadataName: 'agent',
      type: 'updated' as const,
      recordId: 'agent-id',
      properties: {},
    };

    expect(
      invalidateSectorScopedMetadataEvents([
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

  it('emits only one navigation collection signal and keeps layout signals separate', () => {
    expect(
      invalidateSectorScopedMetadataEvents([
        {
          metadataName: 'navigationMenuItem',
          type: 'updated',
          recordId: 'menu-item',
          updatedCollectionHash: 'menu-hash',
          properties: {
            after: { targetRecordIdentifier: { labelIdentifier: 'label' } },
          },
        },
        {
          metadataName: 'pageLayout',
          type: 'created',
          recordId: 'new-layout',
          properties: {},
        },
        {
          metadataName: 'navigationMenuItem',
          type: 'deleted',
          recordId: 'removed-menu-item',
          properties: { before: { targetRecordId: 'removed-record' } },
        },
      ]),
    ).toEqual([
      {
        metadataName: 'navigationMenuItem',
        type: 'updated',
        recordId: '',
        properties: {},
      },
      {
        metadataName: 'pageLayout',
        type: 'updated',
        recordId: '',
        properties: {},
      },
    ]);
  });

  it('leaves an empty batch unchanged', () => {
    expect(invalidateSectorScopedMetadataEvents([])).toEqual([]);
  });
});
