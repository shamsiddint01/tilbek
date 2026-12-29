import type { ContentResource } from './content-snapshots';

export const AuditAction = {
  loginSuccess: 'auth.login.success',
  loginFailure: 'auth.login.failure',
  loginBlocked: 'auth.login.blocked',
  register: 'auth.register',
  userCreate: 'user.create',
  userUpdate: 'user.update',
  userDelete: 'user.delete',
  userStatusChange: 'user.status.change',
  userSignOut: 'user.sign-out',
  userUnlock: 'user.unlock',
  userRoleAssign: 'user.role.assign',
  userRoleRemove: 'user.role.remove',
  userPermissionAssign: 'user.permission.assign',
  userPermissionRemove: 'user.permission.remove',
  roleCreate: 'role.create',
  roleUpdate: 'role.update',
  roleDelete: 'role.delete',
  rolePermissionAssign: 'role.permission.assign',
  rolePermissionRemove: 'role.permission.remove',
  permissionCreate: 'permission.create',
  permissionUpdate: 'permission.update',
  permissionDelete: 'permission.delete',
  settingsUpdate: 'settings.update',
  auditExport: 'security.audit.export',
  accessDenied: 'security.access.denied',
} as const;

/** Changes to words and to the lists they are built from. */
export type ContentAuditActionName =
  `${ContentResource}.${'create' | 'update' | 'delete'}`;

export type AuditActionName =
  | (typeof AuditAction)[keyof typeof AuditAction]
  | ContentAuditActionName;
