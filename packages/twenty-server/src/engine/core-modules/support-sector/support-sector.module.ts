import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SupportMemberAccessService } from 'src/engine/core-modules/support-sector/support-member-access.service';
import { UserSessionModule } from 'src/engine/core-modules/user-session/user-session.module';
import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportSectorResolver } from 'src/engine/core-modules/support-sector/support-sector.resolver';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { PermissionsModule } from 'src/engine/permissions/permissions.module';
import { provideWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/provide-workspace-scoped-repository';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SupportSectorEntity]),
    UserSessionModule,
    PermissionsModule,
    WorkspaceCacheModule,
  ],
  providers: [
    SupportSectorResolver,
    SupportMemberAccessService,
    SupportSectorService,
    provideWorkspaceScopedRepository(SupportSectorEntity),
  ],
  exports: [SupportSectorService],
})
export class SupportSectorModule {}
