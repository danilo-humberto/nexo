import { type AccessPolicy } from 'src/engine/guards/types/access-policy.type';

export const SUPPORT_TICKET_ACCESS_POLICY = {
  authPrincipals: {
    userSession: {
      standard: true,
      impersonated: false,
      playground: false,
      workspaceAgnostic: false,
    },
    apiKey: false,
    oauthClient: false,
    application: false,
  },
  requiredPermissionFlags: [],
} satisfies AccessPolicy;
