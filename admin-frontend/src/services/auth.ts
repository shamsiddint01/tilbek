import { z } from 'zod'
import { hasPermission } from './admin'
import { setAuthSession } from './auth-session'
import { requestJson } from './http'

const signInResponseSchema = z.object({
  accessToken: z.string().min(1),
  permissions: z.array(z.string()),
  username: z.string().optional(),
  isSuperAdmin: z.boolean().optional(),
})

/** Thrown when the password is right but the account is not an administrator. */
export class NotAdministratorError extends Error {}

export function canOpenPanel(permissions: readonly string[]) {
  return hasPermission(permissions, 'admin-panel:view') || hasPermission(permissions, 'user:get-all')
}

export async function signIn(payload: { login: string; password: string }) {
  const response = await requestJson<unknown>('/v1/users/sign-in', {
    method: 'POST',
    body: payload,
    auth: 'none',
  })
  const session = signInResponseSchema.parse(response)
  // The API enforces access on every request; this only avoids an empty panel.
  if (!canOpenPanel(session.permissions)) throw new NotAdministratorError()
  setAuthSession(session)
}
