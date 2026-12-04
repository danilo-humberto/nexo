import { Injectable } from '@nestjs/common';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';

@Injectable()
export class SupportTicketTrackingTokenService {
  constructor(private readonly config: TwentyConfigService) {}

  issue(workspaceId: string, ticketId: string): string {
    const secret =
      this.config.get('ENCRYPTION_KEY') || this.config.get('APP_SECRET');

    if (!secret) {
      throw new Error(
        'Support ticket tracking requires an instance encryption key.',
      );
    }

    return this.sign(workspaceId, ticketId, secret);
  }

  matches(workspaceId: string, ticketId: string, token: string): boolean {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return false;
    }

    const provided = Buffer.from(token);
    const current = timingSafeEqual(
      provided,
      Buffer.from(this.issue(workspaceId, ticketId)),
    );
    const fallback = this.config.get('FALLBACK_ENCRYPTION_KEY');

    return (
      current ||
      Boolean(
        fallback &&
        timingSafeEqual(
          provided,
          Buffer.from(this.sign(workspaceId, ticketId, fallback)),
        ),
      )
    );
  }

  private sign(workspaceId: string, ticketId: string, secret: string) {
    return createHmac('sha256', secret)
      .update(`support-ticket-tracking/v1/${workspaceId}/${ticketId}`)
      .digest('base64url');
  }
}
