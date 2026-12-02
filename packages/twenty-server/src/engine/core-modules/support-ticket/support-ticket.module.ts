import { Module } from '@nestjs/common';

import { TokenModule } from 'src/engine/core-modules/auth/token/token.module';
import { FileModule } from 'src/engine/core-modules/file/file.module';
import { SupportTicketAttachmentController } from 'src/engine/core-modules/support-ticket/support-ticket-attachment.controller';
import { SupportTicketAttachmentService } from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';
import { SupportSectorModule } from 'src/engine/core-modules/support-sector/support-sector.module';
import { SupportTicketResolver } from 'src/engine/core-modules/support-ticket/support-ticket.resolver';
import { SupportTicketService } from 'src/engine/core-modules/support-ticket/support-ticket.service';
import { PermissionsModule } from 'src/engine/permissions/permissions.module';
import { WorkspaceCacheStorageModule } from 'src/engine/workspace-cache-storage/workspace-cache-storage.module';

@Module({
  imports: [
    SupportSectorModule,
    FileModule,
    PermissionsModule,
    TokenModule,
    WorkspaceCacheStorageModule,
  ],
  controllers: [SupportTicketAttachmentController],
  providers: [
    SupportTicketResolver,
    SupportTicketService,
    SupportTicketAttachmentService,
  ],
})
export class SupportTicketModule {}
