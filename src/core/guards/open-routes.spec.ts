import { RequestMethod, Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RequiresKey } from '../decorators/requires.decorator';

/**
 * Every route a visitor or any signed-in person can call without a permission.
 * Add one here only when that is meant; those marked (signed in) check it themselves.
 */
const openRoutes = [
  'GET health',
  'GET health/address',
  'GET v1/admin/me', // signed in
  'GET v1/game/leaderboard', // signed in
  'GET v1/profile', // signed in
  'GET v1/settings/public',
  'PATCH v1/profile', // signed in
  'POST v1/auth/register',
  'POST v1/game/leaderboard', // signed in
  'POST v1/profile/password', // signed in
  'POST v1/users/sign-in',
];

function controllers(): Type[] {
  const root = join(process.cwd(), 'src');
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.controller.ts'))
    .flatMap((file) => Object.values(require(join(root, file)) as Record<string, Type>))
    .filter((item) => typeof item === 'function' && Reflect.hasMetadata(PATH_METADATA, item));
}

function routesWithoutPermission(controller: Type): string[] {
  if (Reflect.getMetadata(RequiresKey, controller)?.length) return [];
  const prefix = Reflect.getMetadata(PATH_METADATA, controller) as string;
  const prototype = controller.prototype as Record<string, object>;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler = prototype[name];
    const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
    if (method === undefined || Reflect.getMetadata(RequiresKey, handler)?.length) return [];
    const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
    return `${RequestMethod[method]} ${[prefix, path].filter((part) => part !== '/').join('/')}`;
  });
}

describe('routes', () => {
  it('need a permission unless they are listed as open', () => {
    const found = controllers();
    expect(found.length).toBeGreaterThan(8);
    expect(found.flatMap(routesWithoutPermission).sort()).toEqual([...openRoutes].sort());
  });
});
