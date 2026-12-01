import { createHash } from 'node:crypto';
import { type Request } from 'express';
import { Strategy as GooglePassportStrategy } from 'passport-google-oauth20';
import { Strategy as MicrosoftPassportStrategy } from 'passport-microsoft';

import { GoogleStrategy } from 'src/engine/core-modules/auth/strategies/google.auth.strategy';
import { MicrosoftStrategy } from 'src/engine/core-modules/auth/strategies/microsoft.auth.strategy';
import { type TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

const config = {
  get: jest.fn().mockReturnValue('fixture'),
} as unknown as TwentyConfigService;

const makeRequest = (query: Request['query']) =>
  ({ query, params: { workspaceId: 'workspace' } }) as unknown as Request;

describe('Social login invitation state', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    {
      ProviderStrategy: GoogleStrategy,
      PassportStrategy: GooglePassportStrategy,
    },
    {
      ProviderStrategy: MicrosoftStrategy,
      PassportStrategy: MicrosoftPassportStrategy,
    },
  ])(
    'keeps the personal link digest for $ProviderStrategy.name',
    ({ ProviderStrategy, PassportStrategy }) => {
      const authenticate = jest
        .spyOn(PassportStrategy.prototype, 'authenticate')
        .mockImplementation(() => undefined);
      const strategy = new ProviderStrategy(config);
      const inviteToken = 'fixture-personal-link';

      strategy.authenticate(makeRequest({ inviteToken }), {});

      const state = authenticate.mock.calls[0][1]?.state;

      expect(JSON.parse(state)).toEqual({
        workspaceId: 'workspace',
        workspacePersonalInviteDigest: createHash('sha256')
          .update(inviteToken)
          .digest('hex'),
      });
      expect(state).not.toContain(inviteToken);
    },
  );

  it('keeps the same digest on a Microsoft retry', () => {
    const authenticate = jest
      .spyOn(MicrosoftPassportStrategy.prototype, 'authenticate')
      .mockImplementation(() => undefined);
    const strategy = new MicrosoftStrategy(config);

    strategy.authenticate(
      makeRequest({
        workspacePersonalInviteDigest: 'fixture-digest',
        oauthRetryCount: '1',
      }),
      {},
    );

    expect(JSON.parse(authenticate.mock.calls[0][1]?.state)).toEqual({
      workspaceId: 'workspace',
      workspacePersonalInviteDigest: 'fixture-digest',
      oauthRetryCount: 1,
    });
  });
});
