import { useCallback, useEffect, useRef } from 'react'
import { TURNSTILE_SITE_KEY, loadTurnstile } from '../lib/turnstile'

const NOT_CHECKED = 'We couldn’t check that you’re a person. Reload the page and try again.'
const BLOCKED = 'The “are you a person?” check couldn’t load. If you use an ad or tracker blocker, allow challenges.cloudflare.com, then reload.'
/** How long a sign-in waits for the check. Turnstile retries on its own while we wait. */
const WAIT_MS = 45_000

/**
 * The Turnstile check for an auth form. Usually invisible; it only shows a box when
 * Cloudflare wants a click. `run(fn)` hands `fn` a fresh token (each one works once),
 * and if Supabase still rejects it as a failed check, gets another and tries once more.
 * Without a site key it passes undefined and shows nothing.
 */
export function useCaptcha() {
  const box = useRef<HTMLDivElement>(null)
  const id = useRef<string | null>(null)
  const token = useRef<string | null>(null)
  const blocked = useRef(false)
  const waiting = useRef<((t: string | null) => void)[]>([])

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return
    let cancelled = false
    const settle = (t: string | null) => waiting.current.splice(0).forEach((w) => w(t))
    loadTurnstile()
      .then((ts) => {
        if (cancelled || !box.current) return
        id.current = ts.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY!,
          action: 'auth',
          appearance: 'interaction-only',
          size: 'flexible',
          theme: 'light',
          retry: 'auto',
          'refresh-expired': 'auto',
          callback: (t) => {
            token.current = t
            settle(t)
          },
          'expired-callback': () => {
            token.current = null
          },
          // Turnstile retries by itself after an error, so anyone waiting keeps waiting
          // for that retry instead of failing at once.
          'error-callback': () => {
            token.current = null
            return true
          },
        })
      })
      .catch(() => {
        blocked.current = true
        settle(null)
      })
    return () => {
      cancelled = true
      // Never let the widget's own cleanup break the page that replaces the form.
      try {
        if (id.current) window.turnstile?.remove(id.current)
      } catch {
        /* already gone */
      }
      id.current = null
    }
  }, [])

  const take = useCallback(async (): Promise<string | undefined> => {
    if (!TURNSTILE_SITE_KEY) return undefined
    if (blocked.current) throw new Error(BLOCKED)
    const t =
      token.current ??
      (await new Promise<string | null>((resolve) => {
        waiting.current.push(resolve)
        setTimeout(() => resolve(null), WAIT_MS)
      }))
    token.current = null
    try {
      if (id.current) window.turnstile?.reset(id.current)
    } catch {
      /* the form is closing */
    }
    if (!t) throw new Error(blocked.current ? BLOCKED : NOT_CHECKED)
    return t
  }, [])

  const run = useCallback(
    async <T,>(fn: (captchaToken: string | undefined) => Promise<T>): Promise<T> => {
      try {
        return await fn(await take())
      } catch (err) {
        // A token Supabase refused (expired, already used): one more try with a fresh one.
        const m = ((err as { message?: string } | null)?.message ?? '').toLowerCase()
        if (!TURNSTILE_SITE_KEY || !m.includes('captcha')) throw err
        return await fn(await take())
      }
    },
    [take],
  )

  const widget = TURNSTILE_SITE_KEY ? <div ref={box} className="flex w-full justify-center [color-scheme:light]" /> : null
  return { widget, run }
}
