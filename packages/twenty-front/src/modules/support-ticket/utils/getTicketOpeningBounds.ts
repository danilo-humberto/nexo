import { addDays, parseISO, startOfDay } from 'date-fns';

export const getTicketOpeningBounds = (range: {
  start: string;
  end: string;
}) => ({
  openedFrom: parseISO(range.start).toISOString(),
  // A daylight-saving change can move the start of the last day to 01:00.
  openedBefore: startOfDay(addDays(parseISO(range.end), 1)).toISOString(),
});
