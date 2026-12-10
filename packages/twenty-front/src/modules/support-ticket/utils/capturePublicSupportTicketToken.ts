import { matchPath } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

export const getPublicSupportTicketToken = (): string => {
  const token: unknown = window.history.state?.publicSupportTicketToken;

  return typeof token === 'string' ? token : '';
};

export const capturePublicSupportTicketToken = () => {
  const { pathname, search, hash } = window.location;

  if (!hash || !matchPath(AppPath.PublicSupportTicketTracking, pathname)) {
    return;
  }

  const token = hash.slice(1);

  // Keep access after a reload in this history entry, while leaving the
  // credential out of URLs collected by the browser's telemetry integrations.
  window.history.replaceState(
    {
      ...window.history.state,
      publicSupportTicketToken: /^[A-Za-z0-9_-]{43}$/.test(token)
        ? token
        : null,
    },
    '',
    pathname + search,
  );
};
