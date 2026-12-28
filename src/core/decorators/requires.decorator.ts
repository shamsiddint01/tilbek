import { SetMetadata } from '@nestjs/common';

export const RequiresKey = 'permission';
/** The user must hold every listed permission. */
export const Requires = (...values: [string, ...string[]]) =>
  SetMetadata(RequiresKey, values.length === 1 ? values[0] : values);
