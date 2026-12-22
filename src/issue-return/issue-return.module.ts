import { Module } from '@nestjs/common';
import { IssueReturnController } from './issue-return.controller';
import { IssueReturnService } from './issue-return.service';

@Module({ controllers: [IssueReturnController], providers: [IssueReturnService] })
export class IssueReturnModule {}
