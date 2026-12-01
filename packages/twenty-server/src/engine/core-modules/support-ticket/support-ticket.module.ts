import { Module } from '@nestjs/common';

import { SupportSectorModule } from 'src/engine/core-modules/support-sector/support-sector.module';
import { SupportTicketResolver } from 'src/engine/core-modules/support-ticket/support-ticket.resolver';
import { SupportTicketService } from 'src/engine/core-modules/support-ticket/support-ticket.service';
import { PermissionsModule } from 'src/engine/permissions/permissions.module';

@Module({
  imports: [SupportSectorModule, PermissionsModule],
  providers: [SupportTicketResolver, SupportTicketService],
})
export class SupportTicketModule {}
