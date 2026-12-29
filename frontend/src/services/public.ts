import { requestJson } from './http'

export interface PublicSettings {
  appName: string
  supportEmail: string
  defaultLocale: 'uz' | 'en' | 'ru'
  maintenanceMode: boolean
  maintenanceMessage: string
  registrationEnabled: boolean
  /** Empty while there is nothing to announce. */
  announcement?: string
  requireApproval: boolean
}

export interface RegisterRequest {
  firstName: string
  lastName: string
  username: string
  gender: 'male' | 'female'
  birthDate: string
  password: string
  phoneNumber: string
}

/** Endpoints that need no sign-in. They always use the real API. */
export const publicApi = {
  settings: (signal?: AbortSignal) =>
    requestJson<PublicSettings>('/v1/settings/public', { signal, auth: 'none', live: true }),
  register: (payload: RegisterRequest) =>
    requestJson<{ requiresApproval: boolean }>('/v1/auth/register', {
      method: 'POST',
      body: payload,
      auth: 'none',
      live: true,
    }),
}
