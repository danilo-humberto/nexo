import { renderEmail, SendInviteLinkEmail } from 'twenty-emails';

describe('Nexo workspace invitation', () => {
  beforeAll(() => {
    jest.useRealTimers();
  });

  it('keeps the invitation link, brand and sender in HTML and plain text', async () => {
    const link = 'https://nexo.example/invite/test-token';
    const template = SendInviteLinkEmail({
      link,
      serverUrl: 'https://nexo.example',
      locale: 'pt-BR',
      sender: {
        firstName: 'Ana',
        lastName: 'Souza',
        email: 'ana@atlas.example',
      },
      workspace: { name: 'Atlas & <Equipe>', logo: undefined },
    });
    const html = await renderEmail(template);
    const text = await renderEmail(template, { plainText: true });

    expect(html).toContain(
      'https://nexo.example/images/branding/email/invite.png',
    );
    expect(html).toContain('Vamos trabalhar juntos?');
    expect(html).toContain('Atlas &amp; &lt;Equipe&gt;');
    expect(html).toContain('href="' + link + '"');
    for (const body of [html, text]) {
      expect(body).toContain('Ana Souza');
      expect(body).toContain('Nexo');
      expect(body).toContain('Aceitar convite');
      expect(body).toContain(link);
      expect(body).not.toContain('Twenty');
    }
  });

  it('preserves the existing localized invitation when the new copy is unavailable', async () => {
    const html = await renderEmail(
      SendInviteLinkEmail({
        ...SendInviteLinkEmail.PreviewProps,
        locale: 'es-ES',
      }),
    );
    expect(html).toContain('te ha invitado');
    expect(html).toContain('Aceptar invitación');
    expect(html).not.toContain('Twenty');
  });
});
