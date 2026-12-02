import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';

import { Response } from 'express';
import { pipeline } from 'node:stream/promises';

import { FileFolder } from 'twenty-shared/types';

import { FileService } from 'src/engine/core-modules/file/services/file.service';
import { SUPPORT_TICKET_ACCESS_POLICY } from 'src/engine/core-modules/support-ticket/support-ticket-access-policy.constant';
import { SupportTicketService } from 'src/engine/core-modules/support-ticket/support-ticket.service';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthUserWorkspaceId } from 'src/engine/decorators/auth/auth-user-workspace-id.decorator';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';
import { JwtAuthGuard } from 'src/engine/guards/jwt-auth.guard';
import { PermissionsRestApiExceptionFilter } from 'src/engine/permissions/utils/permissions-rest-api-exception.filter';

@Controller('support-tickets')
@UseGuards(JwtAuthGuard, AccessPolicyGuard(SUPPORT_TICKET_ACCESS_POLICY))
@UseFilters(PermissionsRestApiExceptionFilter)
export class SupportTicketAttachmentController {
  constructor(
    private readonly supportTicketService: SupportTicketService,
    private readonly fileService: FileService,
  ) {}

  @Get(':ticketId/attachments/:fileId')
  async download(
    @AuthWorkspace() { id: workspaceId }: WorkspaceEntity,
    @AuthUserWorkspaceId() userWorkspaceId: string,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Res() response: Response,
  ) {
    const { label } = await this.supportTicketService.getAttachment(
      { workspaceId, userWorkspaceId },
      ticketId,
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
