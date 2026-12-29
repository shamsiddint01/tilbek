import type { WordGap } from './words'
import { requestJson, requestVoid } from './http'

export type UserGender = 'male' | 'female'

export type UserStatus = 'active' | 'inactive' | 'suspended'

export interface RoleSummary {
  id: number
  title: string
}

export interface AdminUser {
  id: number
  username: string
  firstName: string
  lastName: string
  profileImage: string | null
  gender: UserGender
  birthDate: string
  phoneNumber: string
  status: UserStatus
  statusReason: string | null
  statusChangedAt: string | null
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
  roles: RoleSummary[]
  isAdministrator: boolean
  isSuperAdmin: boolean
}

export interface AdministratorRow extends AdminUser {
  actionsLast30d: number
  lastActivityAt: string | null
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface AuditLogEntry {
  id: string
  actorId: number | null
  actorUsername: string | null
  action: string
  targetType: string | null
  targetId: string | null
  targetLabel: string | null
  success: boolean
  ipAddress: string | null
  userAgent: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

export interface AdminNotification {
  id: string
  severity: 'info' | 'warning' | 'critical'
  title: string
  message: string
  link?: string
}

export interface AdminOverview {
  stats: {
    totalUsers: number
    activeUsers: number
    inactiveUsers: number
    suspendedUsers: number
    newUsers7d: number
    newUsers30d: number
    activeLast7d: number
    administrators: number
    superAdmins: number
    logins24h: number
    failedLogins24h: number
    blockedLogins24h: number
    events24h: number
  }
  commerce: { applicable: boolean; transactions: number | null; revenue: number | null }
  userGrowth: { day: string; registrations: number; total: number }[]
  activity: { day: string; succeeded: number; failed: number }[]
  roleBreakdown: { id: number; title: string; users: number }[]
  recentRegistrations: AdminUser[]
  recentActivity: AuditLogEntry[]
  notifications: AdminNotification[]
  generatedAt: string
}

export interface AdminLearning {
  totals: {
    learners: number
    activeLearners7d: number
    reviews7d: number
    /** 0 to 100, or null when nobody answered. */
    accuracy7d: number | null
  }
  days: { day: string; reviews: number; correct: number; learners: number }[]
  hardestWords: { id: number; word: string; reviews: number; accuracy: number }[]
  quietLearners: { id: number; username: string; firstName: string; lastName: string; lastReviewedAt: string }[]
  /** How many words have no translation, no definition and so on. */
  gaps: Record<WordGap, number>
}

export interface AdminMe {
  user: AdminUser
  permissions: string[]
  isSuperAdmin: boolean
}

export interface AdminUserDetail {
  user: AdminUser
  permissionOverrides: { permissionId: number; key: string; isAllowed: boolean }[]
  effectivePermissions: string[]
  stats: { wordsInProgress: number; wordListCategories: number }
  recentActivity: AuditLogEntry[]
}

export interface AdminRole {
  id: number
  title: string
  description: string | null
  users: number
  permissions: number
  isSuperAdmin: boolean
  isAdministrator: boolean
}

export interface PermissionDefinition {
  id: number
  resource: string
  action: string
  description: string | null
}

export interface RolePermissionRow {
  roleId: number
  permissionId: number
  permission: PermissionDefinition
}

export interface SystemSettings {
  general: { appName: string; supportEmail: string; defaultLocale: 'uz' | 'en' | 'ru' }
  platform: { maintenanceMode: boolean; maintenanceMessage: string; defaultPageSize: number }
  registration: { enabled: boolean; requireApproval: boolean; defaultRoleId: number | null }
  security: {
    minPasswordLength: number
    maxFailedLoginAttempts: number
    lockoutMinutes: number
    sessionHours: number
  }
  notifications: {
    failedLoginAlertThreshold: number
    notifyNewRegistrations: boolean
    notifySuspensions: boolean
    notifyPendingApprovals: boolean
  }
}

export type SettingsSection = keyof SystemSettings

export interface SettingsResponse {
  values: SystemSettings
  meta: Record<SettingsSection, { updatedAt: string | null; updatedBy: string | null }>
}

export interface PublicSettings {
  appName: string
  supportEmail: string
  defaultLocale: 'uz' | 'en' | 'ru'
  maintenanceMode: boolean
  maintenanceMessage: string
  registrationEnabled: boolean
  requireApproval: boolean
}

export interface UserListParams {
  search?: string
  roleId?: number
  status?: UserStatus
  page?: number
  pageSize?: number
  sort?: 'createdAt' | 'username' | 'lastLoginAt' | 'name'
  order?: 'asc' | 'desc'
}

export interface AuditLogParams {
  search?: string
  action?: string
  actorId?: number
  targetType?: string
  targetId?: string
  success?: 'true' | 'false'
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

export interface AdminUserPayload {
  firstName: string
  lastName: string
  username: string
  gender: UserGender
  birthDate: string
  phoneNumber: string
  password?: string
  profileImage?: string | null
}

export interface CreateAdminUserPayload extends AdminUserPayload {
  password: string
  roleIds?: number[]
  status?: UserStatus
}

function toQuery(params: object): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

// The admin panel always talks to the real backend, never the demo stub.

export const adminApi = {
  me: (signal?: AbortSignal) =>
    requestJson<AdminMe>('/v1/admin/me', { signal }),
  overview: (signal?: AbortSignal) =>
    requestJson<AdminOverview>('/v1/admin/overview', { signal }),
  learning: (signal?: AbortSignal) =>
    requestJson<AdminLearning>('/v1/admin/learning', { signal }),
  listUsers: (params: UserListParams, signal?: AbortSignal) =>
    requestJson<Page<AdminUser>>(`/v1/admin/users${toQuery(params)}`, { signal }),
  getUser: (id: number, signal?: AbortSignal) =>
    requestJson<AdminUserDetail>(`/v1/admin/users/${id}`, { signal }),
  createUser: (payload: CreateAdminUserPayload) =>
    requestJson<AdminUser>('/v1/admin/users', { method: 'POST', body: payload }),
  updateUser: (id: number, payload: Partial<AdminUserPayload>) =>
    requestJson<AdminUser>(`/v1/admin/users/${id}`, { method: 'PATCH', body: payload }),
  setStatus: (id: number, status: UserStatus, reason?: string) =>
    requestJson<AdminUser>(`/v1/admin/users/${id}/status`, {
      method: 'PATCH',
      body: reason ? { status, reason } : { status },
    }),
  setRoles: (id: number, roleIds: number[]) =>
    requestJson<AdminUser>(`/v1/admin/users/${id}/roles`, {
      method: 'PUT',
      body: { roleIds },
    }),
  /** Ends every open session of the user, on all devices. */
  signOutUser: (id: number) =>
    requestVoid(`/v1/admin/users/${id}/sign-out`, { method: 'POST' }),
  deleteUser: (id: number) =>
    requestVoid(`/v1/admin/users/${id}`, { method: 'DELETE' }),
  listAdministrators: (params: UserListParams, signal?: AbortSignal) =>
    requestJson<Page<AdministratorRow>>(`/v1/admin/administrators${toQuery(params)}`, {
      signal,
    }),
  listRoles: (signal?: AbortSignal) =>
    requestJson<AdminRole[]>('/v1/admin/roles', { signal }),
  createRole: (payload: { title: string; description?: string | null }) =>
    requestJson<AdminRole>('/v1/roles/create', { method: 'POST', body: payload }),
  updateRole: (id: number, payload: { title?: string; description?: string | null }) =>
    requestJson<AdminRole>(`/v1/roles/update/${id}`, { method: 'PATCH', body: payload }),
  deleteRole: (id: number) =>
    requestVoid(`/v1/roles/delete/${id}`, { method: 'DELETE' }),
  listPermissions: (signal?: AbortSignal) =>
    requestJson<PermissionDefinition[]>('/v1/permissions/get-all', { signal }),
  getRolePermissions: (id: number, signal?: AbortSignal) =>
    requestJson<RolePermissionRow[]>(`/v1/roles/get-permissions/${id}`, { signal }),
  assignRolePermission: (roleId: number, permissionId: number) =>
    requestJson<unknown>(`/v1/roles/assign-permission/${roleId}`, {
      method: 'POST',
      body: { permissionId },
    }),
  removeRolePermission: (roleId: number, permissionId: number) =>
    requestVoid(`/v1/roles/remove-permission/${roleId}/${permissionId}`, {
      method: 'DELETE',
    }),
  setUserPermission: (userId: number, permissionId: number, isAllowed: boolean) =>
    requestJson<unknown>(`/v1/users/assign-permission/${userId}`, {
      method: 'POST',
      body: { permissionId, isAllowed },
    }),
  removeUserPermission: (userId: number, permissionId: number) =>
    requestVoid(`/v1/users/remove-permission/${userId}/${permissionId}`, {
      method: 'DELETE',
    }),
  listAuditLogs: (params: AuditLogParams, signal?: AbortSignal) =>
    requestJson<Page<AuditLogEntry>>(`/v1/admin/audit-logs${toQuery(params)}`, {
      signal,
    }),
  listAuditActions: (signal?: AbortSignal) =>
    requestJson<string[]>('/v1/admin/audit-logs/actions', { signal }),
  getSettings: (signal?: AbortSignal) =>
    requestJson<SettingsResponse>('/v1/admin/settings', { signal }),
  updateSettings: <K extends SettingsSection>(section: K, values: Partial<SystemSettings[K]>) =>
    requestJson<SystemSettings[K]>(`/v1/admin/settings/${section}`, {
      method: 'PATCH',
      body: values,
    }),
}

export const publicApi = {
  settings: (signal?: AbortSignal) =>
    requestJson<PublicSettings>('/v1/settings/public', { signal, auth: 'none' }),
}

export function hasPermission(permissions: readonly string[], permission: string) {
  return permissions.includes('*') || permissions.includes(permission)
}
