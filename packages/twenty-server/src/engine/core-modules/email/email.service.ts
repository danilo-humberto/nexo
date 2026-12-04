import { Injectable } from '@nestjs/common';

import { type SendMailOptions } from 'nodemailer';

import { EMAIL_SEND_RETRY_BACKOFF } from 'src/engine/core-modules/email/constants/email-send-retry-backoff.constant';
import { EmailSenderJob } from 'src/engine/core-modules/email/email-sender.job';
import { InjectMessageQueue } from 'src/engine/core-modules/message-queue/decorators/message-queue.decorator';
import { MessageQueue } from 'src/engine/core-modules/message-queue/message-queue.constants';
import { MessageQueueService } from 'src/engine/core-modules/message-queue/services/message-queue.service';

export type QueuedEmailOptions = SendMailOptions & {
  redactContentInLogs?: boolean;
};

@Injectable()
export class EmailService {
  constructor(
    @InjectMessageQueue(MessageQueue.emailQueue)
    private readonly messageQueueService: MessageQueueService,
  ) {}

  async send(
    sendMailOptions: QueuedEmailOptions,
    jobId?: string,
  ): Promise<void> {
    const retryOptions = { retryLimit: 3, backoff: EMAIL_SEND_RETRY_BACKOFF };

    if (jobId) {
      // A bulk entry preserves the exact job ID through active, delayed and completed states.
      await this.messageQueueService.bulkAdd<QueuedEmailOptions>(
        EmailSenderJob.name,
        [{ data: sendMailOptions, jobId, isSystemJob: true }],
        { ...retryOptions, doNotCheckDuplicatesBasedOnPrefix: true },
      );

      return;
    }

    await this.messageQueueService.add<QueuedEmailOptions>(
      EmailSenderJob.name,
      sendMailOptions,
      { ...retryOptions, isSystemJob: true },
    );
  }
}
