import { BadRequestException } from '@nestjs/common';

import { Readable } from 'node:stream';

import { type SupportTicketFormSnapshot } from 'twenty-shared/support-ticket-form';
import { FileFolder } from 'twenty-shared/types';
import { type EntityManager, In } from 'typeorm';

import { type FileStorageService } from 'src/engine/core-modules/file-storage/services/file-storage.service';
import { FileEntity } from 'src/engine/core-modules/file/entities/file.entity';
import { SupportTicketAttachmentService } from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';

const WORKSPACE_ID = '10000000-0000-4000-8000-000000000001';
const SECTOR_ID = '10000000-0000-4000-8000-000000000002';
const FIELD_ID = '10000000-0000-4000-8000-000000000003';
const DRAFT_ID = '10000000-0000-4000-8000-000000000004';
const STORED_FILE_ID = '10000000-0000-4000-8000-000000000005';
const APPLICATION_ID = '10000000-0000-4000-8000-000000000006';
const APPLICATION_IDENTIFIER = '10000000-0000-4000-8000-000000000007';

const createSnapshot = (): SupportTicketFormSnapshot => ({
  version: 1,
  sectorId: SECTOR_ID,
  answers: [
    {
      fieldId: FIELD_ID,
      label: 'Recibo',
      type: 'ATTACHMENTS',
      value: [DRAFT_ID],
    },
  ],
});

const setup = () => {
  const storage = {
    writeFile: jest.fn().mockResolvedValue({ id: STORED_FILE_ID }),
  };
  const manager = {
    findOneByOrFail: jest
      .fn()
      .mockResolvedValueOnce({ workspaceCustomApplicationId: APPLICATION_ID })
      .mockResolvedValueOnce({
        id: APPLICATION_ID,
        universalIdentifier: APPLICATION_IDENTIFIER,
      }),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };

  return {
    storage,
    manager,
    runner: manager as unknown as EntityManager,
    service: new SupportTicketAttachmentService(
      storage as unknown as FileStorageService,
    ),
  };
};

describe('support ticket attachments', () => {
  beforeEach(() => {
    jest.useRealTimers();
  });

  it('requires exactly one upload for every attachment reference', async () => {
    const { service, runner, storage } = setup();

    await expect(
      service.stage(runner, WORKSPACE_ID, createSnapshot(), []),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.stage(runner, WORKSPACE_ID, createSnapshot(), [
        { id: FIELD_ID, label: 'recibo.txt', buffer: Buffer.from('recibo') },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.writeFile).not.toHaveBeenCalled();
  });

  it('stores temporary files in the ticket folder and finalizes them in the ticket transaction', async () => {
    const { service, runner, storage, manager } = setup();
    const snapshot = createSnapshot();
    const uploads = await service.readUploads([
      {
        id: DRAFT_ID,
        file: {
          filename: '../recibo.txt',
          mimetype: 'text/plain',
          encoding: '7bit',
          createReadStream: () => Readable.from([Buffer.from('recibo')]),
        },
      },
    ]);

    const staged = await service.stage(runner, WORKSPACE_ID, snapshot, uploads);

    expect(storage.writeFile).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: WORKSPACE_ID,
        fileFolder: FileFolder.SupportTicketAttachment,
        settings: {
          isTemporaryFile: true,
          toDelete: false,
          expiresAt: expect.any(String),
        },
      }),
    );
    expect(manager.update).not.toHaveBeenCalled();
    expect(snapshot.answers[0]?.value).toEqual([DRAFT_ID]);

    await service.promote(runner, WORKSPACE_ID, snapshot, staged);

    expect(manager.update).toHaveBeenCalledWith(
      FileEntity,
      { id: In([STORED_FILE_ID]), workspaceId: WORKSPACE_ID },
      { settings: { isTemporaryFile: false, toDelete: false } },
    );
    expect(snapshot.answers[0]).toMatchObject({
      value: [STORED_FILE_ID],
      attachments: [{ id: STORED_FILE_ID, label: 'recibo.txt' }],
    });
  });
});
