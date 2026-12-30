import { ArgumentsHost, BadRequestException, Catch, ConflictException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

/** PostgreSQL refused a value that came with the request; nothing is wrong with the server. */
const badValueCodes = new Set([
  '22003', // a number that does not fit its column
  '22007', // not a date
  '22008', // a date that does not exist
  '22021', // a zero byte in a text
  '22P02', // not one of the allowed values
  '22P05', // a character that a stored JSON can't hold
  '23502', // empty where a value is needed
]);

export function handleDatabaseError(error: unknown): never {
  if (error instanceof QueryFailedError) {
    const code = error.driverError?.code;
    if (code === '23505') {
      throw new ConflictException('A record with these values already exists.');
    }
    if (
      code === '23503' ||
      code === '23514' ||
      code === 'P0001' ||
      code === '22001'
    ) {
      throw new BadRequestException(
        'The operation violates a database relationship or business rule.',
      );
    }
    if (badValueCodes.has(code)) {
      throw new BadRequestException('A value in the request is empty, too large or not allowed.');
    }
  }

  throw error;
}

/** Catches what the services did not: a refused value is the sender's mistake (400), not a crash (500). */
@Catch(QueryFailedError)
export class DatabaseErrorFilter extends BaseExceptionFilter {
  catch(error: QueryFailedError, host: ArgumentsHost) {
    try {
      handleDatabaseError(error);
    } catch (answer) {
      super.catch(answer, host);
    }
  }
}
