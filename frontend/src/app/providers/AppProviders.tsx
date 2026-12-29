import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { LazyMotion, MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import type { PropsWithChildren } from 'react'
import { ApiError, NetworkError } from '../../services/http'
import i18n, { getStoredLocale, showLocale } from '../../i18n'
import { publicApi } from '../../services/public'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) =>
        failureCount < 1 &&
        (error instanceof NetworkError ||
          (error instanceof ApiError && error.status >= 500)),
    },
    mutations: {
      retry: 0,
    },
  },
})

/** Applies the platform's default language until the user picks their own. */
function PlatformLocale() {
  const { data } = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const locale = data?.defaultLocale
  useEffect(() => {
    if (locale && !getStoredLocale() && i18n.language !== locale) {
      void showLocale(locale)
    }
  }, [locale])
  return null
}

const motionFeatures = () => import('./motion-features').then((module) => module.default)

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <PlatformLocale />
      <LazyMotion features={motionFeatures} strict>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  )
}
