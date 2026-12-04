import { EmailSenderJob } from 'src/engine/core-modules/email/email-sender.job';
import { EmailService } from 'src/engine/core-modules/email/email.service';
import { type MessageQueueService } from 'src/engine/core-modules/message-queue/services/message-queue.service';

describe('EmailService', () => {
  it('hands the same exact job ID to the queue after a repeated notification handoff', async () => {
    const queue = { add: jest.fn(), bulkAdd: jest.fn() };
    const email = new EmailService(queue as unknown as MessageQueueService);
    const message = { to: 'outside@example.test', redactContentInLogs: true };

    await email.send(message, 'support-ticket-test-7');
    await email.send(message, 'support-ticket-test-7');

    expect(queue.add).not.toHaveBeenCalled();
    expect(queue.bulkAdd).toHaveBeenCalledTimes(2);
    expect(queue.bulkAdd).toHaveBeenLastCalledWith(
      EmailSenderJob.name,
      [{ data: message, jobId: 'support-ticket-test-7', isSystemJob: true }],
      expect.objectContaining({
        doNotCheckDuplicatesBasedOnPrefix: true,
        retryLimit: 3,
      }),
    );
  });
});
