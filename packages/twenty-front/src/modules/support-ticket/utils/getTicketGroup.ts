import { type SupportTicket } from '@/support-ticket/graphql/supportTickets';

export const getTicketGroup = (
  { status, dueDate }: Pick<SupportTicket, 'status' | 'dueDate'>,
  today: string,
) => {
  if (status === 'RESOLVED' || status === 'CLOSED') return 'resolved';
  if (!dueDate) return 'none';
  const date = dueDate.slice(0, 10);
  return date < today ? 'late' : date === today ? 'today' : 'future';
};
