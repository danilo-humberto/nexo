import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportSectorResolver } from 'src/engine/core-modules/support-sector/support-sector.resolver';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { PermissionsModule } from 'src/engine/permissions/permissions.module';
import { provideWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/provide-workspace-scoped-repository';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SupportSectorEntity]),
    PermissionsModule,
    WorkspaceCacheModule,
  ],
  providers: [
    SupportSectorResolver,
    SupportSectorService,
    provideWorkspaceScopedRepository(SupportSectorEntity),
  ],
  exports: [SupportSectorService],
})
export class SupportSectorModule {}
