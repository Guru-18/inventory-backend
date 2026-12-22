import { Module } from '@nestjs/common';
import { IssueReturnsController } from './issue-returns.controller';
import { IssueReturnsService } from './issue-returns.service';

@Module({ controllers: [IssueReturnsController], providers: [IssueReturnsService] })
export class IssueReturnsModule {}
