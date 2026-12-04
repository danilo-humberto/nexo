import { Module } from '@nestjs/common';

import { WorkspaceDomainsModule } from 'src/engine/core-modules/domain/workspace-domains/workspace-domains.module';
import { PublicSupportTicketAttachmentController } from 'src/engine/core-modules/support-ticket/public-support-ticket-attachment.controller';
import { PublicSupportTicketResolver } from 'src/engine/core-modules/support-ticket/public-support-ticket.resolver';
import { PublicSupportTicketService } from 'src/engine/core-modules/support-ticket/public-support-ticket.service';
import { SupportTicketTrackingTokenService } from 'src/engine/core-modules/support-ticket/support-ticket-tracking-token.service';
import { ThrottlerModule } from 'src/engine/core-modules/throttler/throttler.module';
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
    WorkspaceDomainsModule,
    FileModule,
    PermissionsModule,
    TokenModule,
    ThrottlerModule,
    WorkspaceCacheStorageModule,
  ],
  exports: [SupportTicketTrackingTokenService, WorkspaceDomainsModule],
  controllers: [
    SupportTicketAttachmentController,
    PublicSupportTicketAttachmentController,
  ],
  providers: [
    PublicSupportTicketResolver,
    PublicSupportTicketService,
    SupportTicketTrackingTokenService,
    SupportTicketResolver,
    SupportTicketService,
    SupportTicketAttachmentService,
  ],
})
export class SupportTicketModule {}
