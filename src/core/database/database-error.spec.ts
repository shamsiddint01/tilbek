import { BadRequestException, ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { handleDatabaseError } from './database-error';

const failure = (code: string) =>
  new QueryFailedError('SELECT 1', [], Object.assign(new Error('refused'), { code }));

describe('handleDatabaseError', () => {
  it.each(['22003', '22021', '22P02', '23502', '23503'])('answers 400 for %s', (code) => {
    expect(() => handleDatabaseError(failure(code))).toThrow(BadRequestException);
  });

  it('answers 409 for a repeated record', () => {
    expect(() => handleDatabaseError(failure('23505'))).toThrow(ConflictException);
  });

  it('keeps a real failure of the database as it is', () => {
    const lost = failure('57P01');
    expect(() => handleDatabaseError(lost)).toThrow(lost);
  });
});
