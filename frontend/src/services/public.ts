import { requestJson } from './http'

export interface PublicSettings {
  appName: string
  supportEmail: string
  defaultLocale: 'uz' | 'en' | 'ru'
  maintenanceMode: boolean
  maintenanceMessage: string
  /** Empty while there is nothing to announce. */
  announcement?: string
}

/** Endpoints that need no sign-in. They always use the real API. */
export const publicApi = {
  settings: (signal?: AbortSignal) =>
    requestJson<PublicSettings>('/v1/settings/public', { signal, auth: 'none', live: true }),
}
