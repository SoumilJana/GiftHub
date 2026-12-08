import * as Sentry from '@sentry/react'
import type { AnyRouter } from '@tanstack/react-router'

// Not a secret: a DSN only lets a browser send events. Kept in code because pushes build without .env.local.
const DSN =
  import.meta.env.VITE_SENTRY_DSN ??
  'https://647a4c65f73c7c8901846132ef0a8d11@o4512563628670976.ingest.de.sentry.io/4512563699712080'

/** Release id, matching the one source maps are uploaded under (vite.config.ts). */
export const RELEASE = __APP_VERSION__.split(' ')[0]

// Query strings can carry one-time tokens (reset links: token_hash, code) and record ids. Drop them.
const scrub = (url: unknown) => (typeof url === 'string' ? url.replace(/[?#].*$/, '') : url)

/** Errors and 10% of page loads, nothing else: no replay, no IP addresses, no URLs with query strings. */
export function startSentry(router: AnyRouter) {
  const live = location.hostname === 'gifthub.grave07.workers.dev'
  // Dev stays quiet unless asked for (VITE_SENTRY_DEV=1), so local mistakes don't fill the inbox.
  if (!import.meta.env.PROD && import.meta.env.VITE_SENTRY_DEV !== '1') return
  Sentry.init({
    dsn: DSN,
    release: RELEASE,
    environment: live ? 'production' : 'local',
    // Collect nothing about people or requests beyond the error itself.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    integrations: [Sentry.tanstackRouterBrowserTracingIntegration(router)],
    tracesSampleRate: live ? 0.1 : 1.0,
    // Only our own Worker (/api); Supabase and Cloudflare get no extra headers.
    tracePropagationTargets: [/^\//],
    beforeSend(event) {
      if (event.request) {
        event.request.url = scrub(event.request.url) as string
        delete event.request.query_string
        delete event.request.cookies
      }
      return event
    },
    beforeSendTransaction(event) {
      if (event.request) event.request.url = scrub(event.request.url) as string
      return event
    },
    beforeBreadcrumb(crumb) {
      if (crumb.category === 'console') return null
      if (crumb.data) for (const k of ['url', 'from', 'to']) if (k in crumb.data) crumb.data[k] = scrub(crumb.data[k])
      return crumb
    },
  })
}

/** For errors the app shows as "Something went wrong": the ones nobody expected. */
export function reportError(error: unknown) {
  Sentry.captureException(error)
}

export const reactErrorHandler = Sentry.reactErrorHandler
