export interface AuthSession {
  accessToken: string
  permissions: string[]
  username?: string
  isSuperAdmin?: boolean
}

const SESSION_STORAGE_KEY = 'blackpearl.superadmin-session'

function isAuthSession(value: unknown): value is AuthSession {
  if (typeof value !== 'object' || value === null) return false
  if (!('accessToken' in value) || typeof value.accessToken !== 'string') {
    return false
  }
  if (
    !('permissions' in value) ||
    !Array.isArray(value.permissions) ||
    !value.permissions.every((permission) => typeof permission === 'string')
  ) {
    return false
  }
  if ('username' in value && typeof value.username !== 'string') return false
  if ('isSuperAdmin' in value && typeof value.isSuperAdmin !== 'boolean') return false
  return value.accessToken.length > 0
}

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null

  const storedSession = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
  if (!storedSession) return null

  let parsedSession: unknown
  try {
    parsedSession = JSON.parse(storedSession)
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    return null
  }

  if (!isAuthSession(parsedSession)) {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    return null
  }
  return parsedSession
}

let activeSession: AuthSession | null = readStoredSession()

export function getAccessToken(): string | null {
  return activeSession?.accessToken ?? null
}

export function setAuthSession(session: AuthSession): void {
  const nextSession: AuthSession = {
    accessToken: session.accessToken,
    permissions: [...session.permissions],
    ...(session.username ? { username: session.username } : {}),
    ...(session.isSuperAdmin ? { isSuperAdmin: true } : {}),
  }
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(nextSession),
    )
  }
  activeSession = nextSession
}

export function getAuthSession(): AuthSession | null {
  return activeSession
    ? {
        accessToken: activeSession.accessToken,
        permissions: [...activeSession.permissions],
        ...(activeSession.username ? { username: activeSession.username } : {}),
        ...(activeSession.isSuperAdmin ? { isSuperAdmin: true } : {}),
      }
    : null
}

export function clearAuthSession(): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
  }
  activeSession = null
}

/** Refreshes the stored permissions, e.g. after an admin changed this user's roles. */
export function updateSessionAccess(permissions: string[], isSuperAdmin: boolean): void {
  if (!activeSession) return
  setAuthSession({ ...activeSession, permissions, isSuperAdmin })
}
