import { Module } from '@nestjs/common';
import { SiteMasterController } from './site-master.controller';
import { SiteMasterService } from './site-master.service';

@Module({ controllers: [SiteMasterController], providers: [SiteMasterService] })
export class SiteMasterModule {}
