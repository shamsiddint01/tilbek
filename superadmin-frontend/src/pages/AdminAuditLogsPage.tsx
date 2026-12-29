import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { ChevronDown, Download, ScrollText, Search } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { Loading } from '../components/ui/Loading'
import { Select } from '../components/ui/Select'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import type { AuditLogParams } from '../services/admin'
import { RequirePermission } from '../layout/RequirePermission'
import { Pagination } from './AdminWidgets'
import { isContentAction, useActionLabel, useDebounced, useErrorMessage, useFormatters } from './admin-utils'
import { ContentChange } from './ContentChange'

const KEYS = ['search', 'action', 'actorId', 'targetType', 'targetId', 'success', 'from', 'to', 'page'] as const

export function AdminAuditLogsPage() {
  return (
    <RequirePermission permission="audit-log:get-all">
      <AuditLogs />
    </RequirePermission>
  )
}

function AuditLogs() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const actionLabel = useActionLabel()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const params: AuditLogParams = {}
  for (const key of KEYS) {
    const value = searchParams.get(key)
    if (value) (params as Record<string, string | number>)[key] = key === 'page' || key === 'actorId' ? Number(value) : value
  }
  const [searchInput, setSearchInput] = useState(params.search ?? '')
  const debouncedSearch = useDebounced(searchInput)
  const [expanded, setExpanded] = useState<string | null>(null)
  usePageTitle(t('sa.tabs.auditLogs'))

  const update = (patch: Partial<AuditLogParams>) => {
    const next = { ...params, page: undefined, ...patch }
    const search = new URLSearchParams()
    for (const [key, value] of Object.entries(next)) {
      if (value !== undefined && value !== '' && !(key === 'page' && value === 1)) search.set(key, String(value))
    }
    setSearchParams(search, { replace: true })
  }

  useEffect(() => {
    if ((params.search ?? '') !== debouncedSearch) update({ search: debouncedSearch || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const logsQuery = useQuery({
    queryKey: ['admin-audit-logs', params],
    queryFn: ({ signal }) => adminApi.listAuditLogs(params, signal),
    placeholderData: keepPreviousData,
  })
  const actionsQuery = useQuery({
    queryKey: ['admin-audit-actions'],
    queryFn: ({ signal }) => adminApi.listAuditActions(signal),
    staleTime: 60_000,
  })
  const download = useMutation({
    mutationFn: () => adminApi.exportAuditLogs(params),
    onSuccess: (file) => {
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
      link.click()
      // Some browsers read the file only after this function has ended.
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      toast.success(t('sa.toast.downloaded'))
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const hasFilters = KEYS.some((key) => key !== 'page' && searchParams.get(key))

  return (
    <div className="sa-page">
      <GlassCard className="sa-card">
        <div className="sa-toolbar">
          <div className="sa-toolbar__title">
            <h2>{t('sa.audit.title')}</h2>
            <p className="sa-muted">{t('sa.audit.subtitle')}</p>
          </div>
          <span className="sa-row-actions">
            {hasFilters && (
              <Button onClick={() => { setSearchInput(''); setSearchParams(new URLSearchParams(), { replace: true }) }} type="button" variant="ghost">
                {t('sa.filters.clear')}
              </Button>
            )}
            <Button loading={download.isPending} onClick={() => download.mutate()} title={t('sa.audit.downloadHint')} type="button" variant="secondary">
              <Download aria-hidden="true" size={16} />
              {t('sa.actionsUi.download')}
            </Button>
          </span>
        </div>
        <div className="sa-filters" role="search">
          <Input
            label={t('sa.filters.search')}
            leadingIcon={<Search size={16} />}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('sa.audit.searchPlaceholder')}
            type="search"
            value={searchInput}
            wrapperClassName="sa-filters__search"
          />
          <Select
            label={t('sa.audit.action')}
            onChange={(e) => update({ action: e.target.value || undefined })}
            options={[{ value: '', label: t('sa.audit.allActions') }, ...(actionsQuery.data ?? []).map((action) => ({ value: action, label: actionLabel(action) }))]}
            value={params.action ?? ''}
          />
          <Select
            label={t('sa.audit.result')}
            onChange={(e) => update({ success: (e.target.value || undefined) as AuditLogParams['success'] })}
            options={[
              { value: '', label: t('sa.audit.allResults') },
              { value: 'true', label: t('sa.audit.succeeded') },
              { value: 'false', label: t('sa.audit.failed') },
            ]}
            value={params.success ?? ''}
          />
          <Input label={t('sa.audit.from')} onChange={(e) => update({ from: e.target.value || undefined })} type="date" value={params.from ?? ''} />
          <Input label={t('sa.audit.to')} onChange={(e) => update({ to: e.target.value || undefined })} type="date" value={params.to ?? ''} />
        </div>
        {params.actorId && (
          <p className="sa-notice">
            {t('sa.audit.filteredByActor', { id: params.actorId })}{' '}
            <button className="sa-link" onClick={() => update({ actorId: undefined })} type="button">{t('sa.filters.clear')}</button>
          </p>
        )}

        {logsQuery.isPending ? (
          <Loading label={t('common.loading')} />
        ) : logsQuery.isError ? (
          <ErrorState description={errorMessage(logsQuery.error)} onRetry={() => void logsQuery.refetch()} title={t('common.loadError')} />
        ) : logsQuery.data.items.length === 0 ? (
          <EmptyState description={t('sa.audit.emptyHint')} icon={<ScrollText size={20} />} title={t('sa.audit.empty')} />
        ) : (
          <>
            <div className={`sa-table-wrap${logsQuery.isFetching ? ' sa-table-wrap--busy' : ''}`}>
              <table className="sa-table sa-table--audit">
                <thead>
                  <tr>
                    <th scope="col">{t('sa.audit.time')}</th>
                    <th scope="col">{t('sa.audit.actor')}</th>
                    <th scope="col">{t('sa.audit.action')}</th>
                    <th scope="col">{t('sa.audit.target')}</th>
                    <th scope="col">{t('sa.audit.result')}</th>
                    <th scope="col">{t('sa.audit.ip')}</th>
                    <th scope="col"><span className="sr-only">{t('sa.audit.details')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {logsQuery.data.items.map((entry) => {
                    const open = expanded === entry.id
                    const hasMeta = Object.keys(entry.metadata ?? {}).length > 0 || entry.userAgent
                    return (
                      <Fragment key={entry.id}>
                        <tr className={entry.success ? '' : 'sa-row--failed'}>
                          <td data-label={t('sa.audit.time')}><time dateTime={entry.createdAt}>{fmt.dateTime(entry.createdAt)}</time></td>
                          <td data-label={t('sa.audit.actor')}>
                            {entry.actorUsername ? (
                              entry.actorId ? (
                                <button className="sa-link" onClick={() => update({ actorId: entry.actorId ?? undefined })} type="button">@{entry.actorUsername}</button>
                              ) : (
                                <span>@{entry.actorUsername}</span>
                              )
                            ) : (
                              <span className="sa-muted">{t('sa.audit.system')}</span>
                            )}
                          </td>
                          <td data-label={t('sa.audit.action')}>
                            <span className="sa-action">{actionLabel(entry.action)}</span>
                            <code className="sa-code-hint">{entry.action}</code>
                          </td>
                          <td data-label={t('sa.audit.target')}>
                            {entry.targetLabel ?? entry.targetId ?? '—'}
                            {entry.targetType && <span className="sa-muted"> · {entry.targetType}</span>}
                          </td>
                          <td data-label={t('sa.audit.result')}>
                            <span className={`sa-badge sa-badge--${entry.success ? 'active' : 'suspended'}`}>
                              {entry.success ? t('sa.audit.succeeded') : t('sa.audit.failed')}
                            </span>
                          </td>
                          <td data-label={t('sa.audit.ip')}><code>{entry.ipAddress ?? '—'}</code></td>
                          <td className="sa-table__actions">
                            {hasMeta && (
                              <Button
                                aria-expanded={open}
                                aria-label={t('sa.audit.details')}
                                className={`icon-button sa-expand${open ? ' sa-expand--open' : ''}`}
                                onClick={() => setExpanded(open ? null : entry.id)}
                                type="button"
                                variant="ghost"
                              >
                                <ChevronDown aria-hidden="true" size={16} />
                              </Button>
                            )}
                          </td>
                        </tr>
                        {open && (
                          <tr className="sa-row-details">
                            <td colSpan={7}>
                              {isContentAction(entry.action) ? (
                                <ContentChange metadata={entry.metadata} />
                              ) : (
                                <pre>{JSON.stringify(entry.metadata, null, 2)}</pre>
                              )}
                              {entry.userAgent && <p className="sa-muted">{entry.userAgent}</p>}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              onPageChange={(page) => update({ ...params, page })}
              page={logsQuery.data.page}
              pageSize={logsQuery.data.pageSize}
              total={logsQuery.data.total}
            />
          </>
        )}
      </GlassCard>
    </div>
  )
}
