import { getTicketGroup } from '../getTicketGroup';
it('uses the calendar deadline and gives completed tickets precedence', () => {
  const group = (
    dueDate: string | null,
    status: 'OPEN' | 'RESOLVED' | 'CLOSED' = 'OPEN',
  ) => getTicketGroup({ dueDate, status }, '2026-12-16');
  expect(group(null)).toBe('none');
  expect(group('2026-12-15')).toBe('late');
  expect(group('2026-12-16')).toBe('today');
  expect(group('2026-12-17')).toBe('future');
  expect(group('2026-12-15', 'RESOLVED')).toBe('resolved');
  expect(group(null, 'CLOSED')).toBe('resolved');
});
