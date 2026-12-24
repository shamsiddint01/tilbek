export const SUPER_ADMIN_ROLE = 'Super Admin';
export const ADMIN_ROLE = 'Administrator';

/** Marker stored in a user's cached permission set when they are a Super Admin. */
export const ALL_PERMISSIONS = '*';

export function isSuperAdminRoleTitle(title: string): boolean {
  return title.trim().toLowerCase() === SUPER_ADMIN_ROLE.toLowerCase();
}

/** Roles whose holders count as administrators in the admin panel. */
export function isAdministratorRoleTitle(title: string): boolean {
  const normalized = title.trim().toLowerCase();
  return (
    normalized === SUPER_ADMIN_ROLE.toLowerCase() ||
    normalized === ADMIN_ROLE.toLowerCase()
  );
}
