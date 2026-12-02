import {
  BaseGraphQLError,
  ErrorCode,
} from 'src/engine/core-modules/graphql/utils/graphql-errors.util';

export const supportTicketFormChangeError = () =>
  new BaseGraphQLError(
    'The support ticket form changed. Load its current version.',
    ErrorCode.CONFLICT,
    { reason: 'SUPPORT_TICKET_FORM_CHANGED' },
  );
