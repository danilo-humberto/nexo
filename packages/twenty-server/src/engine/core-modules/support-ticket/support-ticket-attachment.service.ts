import { BadRequestException, Injectable } from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { extname, win32 } from 'node:path';

import { type FileUpload } from 'graphql-upload/processRequest.mjs';
import {
  SUPPORT_TICKET_ATTACHMENT_MAX_BYTES,
  SUPPORT_TICKET_ATTACHMENT_MAX_COUNT,
  type SupportTicketFormSnapshot,
} from 'twenty-shared/support-ticket-form';
import { FileFolder } from 'twenty-shared/types';
import { type EntityManager, In } from 'typeorm';

import { ApplicationEntity } from 'src/engine/core-modules/application/application.entity';
import { FileStorageService } from 'src/engine/core-modules/file-storage/services/file-storage.service';
import { FileEntity } from 'src/engine/core-modules/file/entities/file.entity';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { StreamSizeExceededError } from 'src/utils/stream-size-exceeded-error';
import { streamToBuffer } from 'src/utils/stream-to-buffer';

export type SupportTicketUpload = {
  id: string;
  file: Promise<FileUpload> | FileUpload;
};

type BufferedUpload = { id: string; label: string; buffer: Buffer };
type StagedAttachment = { draftId: string; id: string; label: string };

const TEMPORARY_ATTACHMENT_LIFETIME_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class SupportTicketAttachmentService {
  constructor(private readonly fileStorageService: FileStorageService) {}

  async readUploads(uploads: SupportTicketUpload[]): Promise<BufferedUpload[]> {
    const identifiers = new Set(uploads.map(({ id }) => id.toLowerCase()));

    if (
      uploads.length > SUPPORT_TICKET_ATTACHMENT_MAX_COUNT ||
      identifiers.size !== uploads.length
    ) {
      throw new BadRequestException('Invalid support ticket attachments.');
    }

    let bytesRemaining = SUPPORT_TICKET_ATTACHMENT_MAX_BYTES;
    const buffered: BufferedUpload[] = [];

    for (const { id, file } of uploads) {
      const { filename, createReadStream } = await file;
      const label = win32
        .basename(filename)
        .replace(/[\p{Cc}\p{Cf}]/gu, '')
        .trim()
        .slice(0, 160);

      if (!label || bytesRemaining === 0) {
        throw new BadRequestException('Invalid support ticket attachment.');
      }

      try {
        const buffer = await streamToBuffer(createReadStream(), bytesRemaining);

        if (buffer.length === 0) {
          throw new BadRequestException('Empty support ticket attachment.');
        }

        bytesRemaining -= buffer.length;
        buffered.push({ id: id.toLowerCase(), label, buffer });
      } catch (error) {
        if (error instanceof StreamSizeExceededError) {
          throw new BadRequestException(
            'Support ticket attachments are too large.',
          );
        }

        throw error;
      }
    }

    return buffered;
  }

  async stage(
    manager: EntityManager,
    workspaceId: string,
    snapshot: SupportTicketFormSnapshot,
    uploads: BufferedUpload[],
  ): Promise<StagedAttachment[]> {
    this.matchReferences(
      snapshot,
      uploads.map(({ id }) => id),
    );

    const workspace = await manager.findOneByOrFail(WorkspaceEntity, {
      id: workspaceId,
    });
    const application = await manager.findOneByOrFail(ApplicationEntity, {
      id: workspace.workspaceCustomApplicationId,
      workspaceId,
    });
    const staged: StagedAttachment[] = [];

    for (const { id, label, buffer } of uploads) {
      const fileId = randomUUID();
      const extension = extname(label).toLowerCase();
      const resourcePath = /^[.][a-z0-9]{1,12}$/u.test(extension)
        ? `${fileId}${extension}`
        : fileId;

      // The existing temporary-file cleanup can reclaim uploads after a failed transaction.
      const file = await this.fileStorageService.writeFile({
        sourceFile: buffer,
        fileId,
        resourcePath,
        fileFolder: FileFolder.SupportTicketAttachment,
        applicationUniversalIdentifier: application.universalIdentifier,
        applicationId: application.id,
        workspaceId,
        settings: {
          isTemporaryFile: true,
          toDelete: false,
          expiresAt: new Date(
            Date.now() + TEMPORARY_ATTACHMENT_LIFETIME_MS,
          ).toISOString(),
        },
      });

      staged.push({ draftId: id, id: file.id, label });
    }

    return staged;
  }

  async promote(
    manager: EntityManager,
    workspaceId: string,
    snapshot: SupportTicketFormSnapshot,
    staged: StagedAttachment[],
  ) {
    const answers = this.matchReferences(
      snapshot,
      staged.map(({ draftId }) => draftId),
    );

    if (staged.length === 0) {
      return;
    }

    const update = await manager.update(
      FileEntity,
      { id: In(staged.map(({ id }) => id)), workspaceId },
      { settings: { isTemporaryFile: false, toDelete: false } },
    );

    if (update.affected !== staged.length) {
      throw new BadRequestException('Support ticket attachment is missing.');
    }

    const attachmentsByDraftId = new Map(
      staged.map(({ draftId, id, label }) => [draftId, { id, label }]),
    );

    for (const answer of answers) {
      if (Array.isArray(answer.value)) {
        answer.attachments = answer.value.map((id) => {
          const attachment = attachmentsByDraftId.get(id);

          if (!attachment) {
            throw new BadRequestException(
              'Support ticket attachment is missing.',
            );
          }

          return attachment;
        });
        answer.value = answer.attachments.map(({ id }) => id);
      }
    }
  }

  private matchReferences(
    snapshot: SupportTicketFormSnapshot,
    draftIds: string[],
  ) {
    const answers = snapshot.answers.filter(
      ({ type }) => type === 'ATTACHMENTS',
    );
    const references = answers.flatMap(({ value }) =>
      Array.isArray(value) ? value : [],
    );
    const identifiers = new Set(references);

    if (
      identifiers.size !== references.length ||
      identifiers.size !== draftIds.length ||
      identifiers.size !== new Set(draftIds).size ||
      draftIds.some((id) => !identifiers.has(id))
    ) {
      throw new BadRequestException(
        'The submitted attachments do not match the form.',
      );
    }

    return answers;
  }
}
