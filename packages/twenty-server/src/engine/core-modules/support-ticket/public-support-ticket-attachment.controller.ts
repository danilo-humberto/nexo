import {
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Res,
  UseGuards,
} from '@nestjs/common';

import { Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { FileFolder } from 'twenty-shared/types';

import { FileService } from 'src/engine/core-modules/file/services/file.service';
import { PublicSupportTicketService } from 'src/engine/core-modules/support-ticket/public-support-ticket.service';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { PublicEndpointGuard } from 'src/engine/guards/public-endpoint.guard';

@Controller('public-support-tickets')
@UseGuards(PublicEndpointGuard, NoPermissionGuard)
export class PublicSupportTicketAttachmentController {
  constructor(
    private readonly tickets: PublicSupportTicketService,
    private readonly fileService: FileService,
  ) {}

  @Get(':workspaceId/:ticketId/attachments/:fileId')
  async download(
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Headers('x-support-ticket-token') token: string | undefined,
    @Res() response: Response,
  ) {
    const { label } = await this.tickets.attachment(
      { workspaceId, ticketId, token: token ?? '' },
      fileId,
    );
    const file = await this.fileService.getFileStreamById({
      fileId,
      workspaceId,
      allowedFileFolders: [FileFolder.SupportTicketAttachment],
    });

    if (!file) {
      throw new NotFoundException('Support ticket attachment not found.');
    }

    response.attachment(label);
    response.set({
      'Content-Type': 'application/octet-stream',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    await pipeline(file.stream, response);
  }
}
