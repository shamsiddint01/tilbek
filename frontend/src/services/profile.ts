import { requestJson, requestVoid } from './http'
import type { UserGender } from './users'

export interface Profile {
  id: number
  firstName: string
  lastName: string
  username: string
  gender: UserGender
  birthDate: string
  phoneNumber: string
  createdAt: string
  minPasswordLength: number
}

export type ProfileChanges = Pick<
  Profile,
  'firstName' | 'lastName' | 'gender' | 'birthDate' | 'phoneNumber'
>

/** The signed-in person's own account. */
export const profileApi = {
  get: (signal?: AbortSignal) => requestJson<Profile>('/v1/profile', { signal }),
  update: (body: ProfileChanges) =>
    requestJson<Profile>('/v1/profile', { method: 'PATCH', body }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    requestVoid('/v1/profile/password', { method: 'POST', body }),
}
