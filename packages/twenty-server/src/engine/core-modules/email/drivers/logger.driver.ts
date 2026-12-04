import { Logger } from '@nestjs/common';

import { type QueuedEmailOptions } from 'src/engine/core-modules/email/email.service';

import { type EmailDriverInterface } from 'src/engine/core-modules/email/drivers/interfaces/email-driver.interface';

export class LoggerDriver implements EmailDriverInterface {
  private readonly logger = new Logger(LoggerDriver.name);

  async send(sendMailOptions: QueuedEmailOptions): Promise<void> {
    if (sendMailOptions.redactContentInLogs) {
      this.logger.log('Email content redacted.');
      return;
    }

    const info =
      `Sent email to: ${sendMailOptions.to}\n` +
      `From: ${sendMailOptions.from}\n` +
      `Subject: ${sendMailOptions.subject}\n` +
      `Content Text: ${sendMailOptions.text}\n` +
      `Content HTML: ${sendMailOptions.html}`;

    this.logger.log(info);
  }
}
