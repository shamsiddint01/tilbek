export interface AuthSession {
  accessToken: string
  permissions: string[]
  username?: string
  isDemo?: boolean
}

let activeSession: AuthSession | null = null

export function getAccessToken(): string | null {
  return activeSession?.accessToken ?? null
}

export function setAuthSession(session: AuthSession): void {
  activeSession = {
    accessToken: session.accessToken,
    permissions: [...session.permissions],
    ...(session.username ? { username: session.username } : {}),
    ...(session.isDemo ? { isDemo: true } : {}),
  }
}

export function getAuthSession(): AuthSession | null {
  return activeSession
    ? {
        accessToken: activeSession.accessToken,
        permissions: [...activeSession.permissions],
        ...(activeSession.username ? { username: activeSession.username } : {}),
        ...(activeSession.isDemo ? { isDemo: true } : {}),
      }
    : null
}

export function clearAuthSession(): void {
  activeSession = null
}
