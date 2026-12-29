import { z } from 'zod'
import { setAuthSession } from './auth-session'
import { requestJson } from './http'

const signInResponseSchema = z.object({
  accessToken: z.string().min(1),
  permissions: z.array(z.string()),
  username: z.string().optional(),
  isSuperAdmin: z.boolean().optional(),
})

/** Thrown when the password is right but the account is not a Super Admin. */
export class NotSuperAdminError extends Error {}

export async function signIn(payload: { login: string; password: string }) {
  const response = await requestJson<unknown>('/v1/users/sign-in', {
    method: 'POST',
    body: payload,
    auth: 'none',
  })
  const session = signInResponseSchema.parse(response)
  // The API enforces access on every request; this only keeps the site to its own users.
  if (!session.isSuperAdmin) throw new NotSuperAdminError()
  setAuthSession(session)
}
