import {
  capturePublicSupportTicketToken,
  getPublicSupportTicketToken,
} from '@/support-ticket/utils/capturePublicSupportTicketToken';

describe('capturePublicSupportTicketToken', () => {
  const trackingPath = '/central-de-chamados/workspace/acompanhar/chamado';
  const token = 'a'.repeat(43);

  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('keeps the code in the current history entry and removes it from the address', () => {
    window.history.replaceState(
      { idx: 3 },
      '',
      `${trackingPath}?lang=pt#${token}`,
    );

    capturePublicSupportTicketToken();
    capturePublicSupportTicketToken();

    expect(window.location.pathname).toBe(trackingPath);
    expect(window.location.search).toBe('?lang=pt');
    expect(window.location.hash).toBe('');
    expect(window.history.state.idx).toBe(3);
    expect(getPublicSupportTicketToken()).toBe(token);
  });

  it('does not reuse a previously captured code when a malformed fragment is present', () => {
    window.history.replaceState(
      { publicSupportTicketToken: token },
      '',
      `${trackingPath}#invalid`,
    );

    capturePublicSupportTicketToken();

    expect(window.location.hash).toBe('');
    expect(getPublicSupportTicketToken()).toBe('');
  });

  it('leaves fragments on other routes alone', () => {
    window.history.replaceState(
      null,
      '',
      '/central-de-chamados/workspace#form',
    );

    capturePublicSupportTicketToken();

    expect(window.location.hash).toBe('#form');
    expect(getPublicSupportTicketToken()).toBe('');
  });
});
