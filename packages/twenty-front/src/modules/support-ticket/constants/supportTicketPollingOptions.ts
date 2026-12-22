export const SUPPORT_TICKET_POLLING_OPTIONS = {
  pollInterval: 5_000,
  skipPollAttempt: () => document.hidden || !navigator.onLine,
  // Background reads must not replace the open panel or its unsent reply.
  notifyOnNetworkStatusChange: false,
};
