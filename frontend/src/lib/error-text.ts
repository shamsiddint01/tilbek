import i18n from '../i18n'
import { ApiError, NetworkError } from '../services/http'

/** What went wrong, in the learner's language. The server's own words are in English. */
export function errorText(error: unknown): string {
  if (error instanceof NetworkError) return i18n.t('errors.network')
  if (!(error instanceof ApiError)) return i18n.t('errors.generic')
  // The superadmin writes the maintenance message.
  if (error.status === 503) return error.message || i18n.t('account.login.maintenance')
  if (error.status === 429) return i18n.t('errors.busy')
  if (error.status === 403) return i18n.t('errors.forbidden')
  if (error.status === 404) return i18n.t('errors.notFound')
  if (error.status >= 500) return i18n.t('errors.server')
  return i18n.t('errors.generic')
}
