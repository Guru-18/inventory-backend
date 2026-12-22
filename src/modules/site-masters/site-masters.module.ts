import { Module } from '@nestjs/common';
import { SiteMastersController } from './site-masters.controller';
import { SiteMastersService } from './site-masters.service';

@Module({ controllers: [SiteMastersController], providers: [SiteMastersService] })
export class SiteMastersModule {}
