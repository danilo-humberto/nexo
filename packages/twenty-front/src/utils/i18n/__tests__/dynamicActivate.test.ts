import { i18n } from '@lingui/core';

import { dynamicActivate } from '~/utils/i18n/dynamicActivate';

describe('dynamicActivate', () => {
  it('lays the document out right to left for a right-to-left locale', async () => {
    await dynamicActivate('he-IL');

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('he-IL');
  });

  it('lays it back out left to right when the locale changes', async () => {
    await dynamicActivate('ar-SA');
    await dynamicActivate('fr-FR');

    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('fr-FR');
  });

  it('keeps the document attributes in sync when the locale is already active', async () => {
    await dynamicActivate('he-IL');
    document.documentElement.lang = '';
    document.documentElement.dir = '';

    await dynamicActivate('he-IL');

    expect(document.documentElement.lang).toBe('he-IL');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('does not notify listeners when the locale is already active', async () => {
    await dynamicActivate('fr-FR');
    const onChange = jest.fn();
    const unsubscribe = i18n.on('change', onChange);

    await dynamicActivate('fr-FR');

    unsubscribe();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('activates once when the same locale is requested twice concurrently', async () => {
    await dynamicActivate('en');
    const onChange = jest.fn();
    const unsubscribe = i18n.on('change', onChange);

    await Promise.all([dynamicActivate('de-DE'), dynamicActivate('de-DE')]);

    unsubscribe();
    expect(i18n.locale).toBe('de-DE');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('keeps the latest requested locale when an earlier activation resolves last', async () => {
    await dynamicActivate('en');

    const pendingFrench = dynamicActivate('fr-FR');
    await dynamicActivate('en');
    await pendingFrench;

    expect(i18n.locale).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('falls back to the source locale for an unknown one', async () => {
    await dynamicActivate('zz-ZZ' as 'en');

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('loads the Portuguese ticket labels by their compiled message IDs', async () => {
    await dynamicActivate('pt-BR');

    expect(i18n._('b/WN/K')).toBe('Meus Chamados');
    expect(i18n._('MBKHT0')).toBe('Chamados do setor');
    expect(i18n._('tJ565m')).toBe('Formulários');
    expect(i18n._('tkEuxs')).toBe('Abrir chamado');
    expect(i18n._('hRKEHp')).toBe('Assunto');
    expect(i18n._('utvFRI')).toBe('Em atendimento');
    expect(i18n._('7yhRjz')).toBe('Fechado');
    expect(i18n._('98SiJI')).toBe('Aguardando solicitante');
    expect(i18n._('LBU8Cy')).toBe('Aberto por');
    expect(i18n._('1W/Z1i')).toBe('Usuário indisponível');
    expect(i18n._('BTsS0Y')).toBe('Data de abertura');
    expect(i18n._('tvd891')).toBe('Vencimento');
    expect(i18n._('Pg/yjn')).toBe('Sem vencimento');
    expect(i18n._('l4dkgI')).toBe('Responsável');
    expect(i18n._('SA98Lm')).toBe('Não atribuído');
  });

  it('reports a missing message once per locale', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await dynamicActivate('pt-BR');
      i18n._('test-missing-message');
      i18n._('test-missing-message');
      await dynamicActivate('en');
      i18n._('test-missing-message');

      const translationWarnings = warn.mock.calls.filter(
        ([message]) =>
          typeof message === 'string' && message.startsWith('[i18n]'),
      );

      expect(translationWarnings).toEqual([
        ['[i18n] Missing translation "test-missing-message" for "pt-BR"'],
        ['[i18n] Missing translation "test-missing-message" for "en"'],
      ]);
    } finally {
      warn.mockRestore();
    }
  });
});
