import { getTicketOpeningBounds } from '@/support-ticket/utils/getTicketOpeningBounds';

describe('getTicketOpeningBounds', () => {
  it.each([
    ['2026-12-15', '2026-12-15', new Date(2026, 11, 16)],
    ['2024-02-28', '2024-02-29', new Date(2024, 2, 1)],
    ['2026-12-15', '2026-12-31', new Date(2027, 0, 1)],
    // Midnight was skipped on this date in America/Sao_Paulo.
    ['2018-11-03', '2018-11-04', new Date(2018, 10, 5)],
  ] as const)(
    'includes all local dates from %s to %s',
    (start, end, nextDay) => {
      expect(getTicketOpeningBounds({ start, end })).toEqual({
        openedFrom: new Date(start + 'T00:00:00').toISOString(),
        openedBefore: nextDay.toISOString(),
      });
    },
  );
});
