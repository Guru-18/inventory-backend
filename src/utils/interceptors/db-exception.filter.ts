import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

/**
 * Turns database refusals caused by what the user typed into messages a store keeper understands
 * (instead of "Internal server error").
 */
export function friendlyDbError(error: QueryFailedError): HttpException | null {
  switch ((error.driverError as { code?: string })?.code) {
    case '22001':
      return new BadRequestException('One of the texts is too long. Shorten it and save again.');
    case '22003':
      return new BadRequestException(
        'One of the numbers is too large. Check the quantities and rates.',
      );
    case '22007':
    case '22008':
      return new BadRequestException('One of the dates is not valid');
    case '23505':
      return new ConflictException(
        'This is already entered (duplicate). Reload the page and check.',
      );
    default:
      return null;
  }
}

@Catch(QueryFailedError)
export class DbExceptionFilter extends BaseExceptionFilter {
  catch(error: QueryFailedError, host: ArgumentsHost) {
    super.catch(friendlyDbError(error) ?? error, host);
  }
}
