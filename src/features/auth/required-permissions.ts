export const requiredPermissions = [
  ['user', 'create'],
  ['user', 'get-all'],
  ['user', 'get-by-id'],
  ['user', 'update'],
  ['user', 'delete'],
  ['user', 'assign-role'],
  ['user', 'remove-role'],
  ['user', 'assign-permission'],
  ['user', 'remove-permission'],
  ['role', 'create'],
  ['role', 'get-all'],
  ['role', 'get-by-id'],
  ['role', 'update'],
  ['role', 'delete'],
  ['role', 'assign-permission'],
  ['role', 'remove-permission'],
  ['permission', 'create'],
  ['permission', 'get-all'],
  ['permission', 'get-by-id'],
  ['permission', 'update'],
  ['permission', 'delete'],
  ['user', 'update-status'],
  ['admin-panel', 'view'],
  ['audit-log', 'get-all'],
  ['setting', 'get-all'],
  ...[
    'language',
    'part-of-speech',
    'relation-rule',
    'pronunciation-category',
    'property-category',
    'property',
    'domain',
    'dictionary',
    'word',
    'pronunciation',
    'meaning',
    'example',
    'translation',
    'collocation',
    'meaning-phrase',
    'learning-progress',
    'word-list-category',
    'word-list',
    'word-list-item',
  ].flatMap((resource) =>
    ['create', 'get-all', 'get-by-id', 'update', 'delete'].map(
      (action) => [resource, action] as const,
    ),
  ),
  ...[
    'pos-property-category',
    'meaning-domain',
    'meaning-property',
    'meaning-relation',
  ].flatMap((resource) =>
    ['create', 'get-all', 'delete'].map(
      (action) => [resource, action] as const,
    ),
  ),
] as const

/**
 * System-level permissions that only the Super Admin role receives from the
 * seed scripts. Ordinary administrators never get them by default, and the
 * admin policy refuses to let them grant these to anyone.
 */
export const superAdminOnlyPermissions = [
  ['setting', 'update'],
  ['admin', 'manage'],
] as const;

/** What learners may change: only their own progress and word lists. */
export const learnerPermissionKeys: ReadonlySet<string> = new Set(
  ['learning-progress', 'word-list-category', 'word-list', 'word-list-item'].flatMap(
    (resource) => ['create', 'update', 'delete'].map((action) => `${resource}:${action}`),
  ),
);

/** Administrative data is never readable by learners, even via "get-all". */
export const staffResources: ReadonlySet<string> = new Set([
  'user',
  'role',
  'permission',
  'audit-log',
  'setting',
  'admin-panel',
  'admin',
]);

/** True for everything a learner does not normally have. */
export function isStaffPermission(key: string): boolean {
  const [resource, action] = key.split(':');
  if (staffResources.has(resource)) return true;
  return action !== 'get-all' && action !== 'get-by-id' && !learnerPermissionKeys.has(key);
}
