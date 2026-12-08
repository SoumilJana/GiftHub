import { reportError } from './sentry'
/** Turns Supabase/Postgres errors into plain sentences that say what to do next. */
export function friendlyError(error: unknown): string {
  const message = (error as { message?: string } | null)?.message ?? ''
  const m = message.toLowerCase()

  const code = (error as { code?: string } | null)?.code ?? ''
  if (code === 'otp_expired') return 'This link has expired or was already used. Send a new one.'
  if (code === 'reauthentication_not_valid' || m.includes('nonce'))
    return 'That code didn’t work. Check the email, or send a new code.'
  if (m.includes('invalid login credentials')) return 'That email and password don’t match. Try again, or reset your password.'
  if (m.includes('user already registered') || m.includes('already been registered'))
    return 'There’s already an account with this email. Sign in instead.'
  if (m.includes('email not confirmed')) return 'Confirm your email first: open the link we sent you, then sign in.'
  if (m.includes('password should be') || m.includes('weak password')) return 'Use a longer password: at least 8 characters.'
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes('security purposes'))
    return 'Too many attempts just now. Wait a minute, then try again.'
  if (m.includes('unable to validate email') || m.includes('invalid email')) return 'Check the email address and try again.'
  if (m.includes('provider is not enabled')) return 'Google sign-in isn’t set up yet. Use email for now.'
  if ((m.includes('sending') && m.includes('email')) || m.includes('not authorized') || m.includes('email_address_not_authorized'))
    return 'We couldn’t send the confirmation email just now. Try again later, or continue with Google.'
  if (m.includes('captcha')) {
    // Supabase says why, e.g. "captcha protection: request disallowed (timeout-or-duplicate)".
    const why = /\(([\w-]+)\)/.exec(message)?.[1]
    return `We couldn’t check that you’re a person. Reload the page and try again.${why ? ` Code ${why}.` : ''}`
  }
  if (m.includes('failed to fetch') || m.includes('network')) return 'Can’t reach GiftHub. Check your connection and try again.'

  // Messages raised by our own database functions are already written for people.
  if (message && /[.!]$/.test(message) && !m.includes('violates') && !m.includes('syntax')) return message

  // Unknown: say which error it was, so a report can be traced.
  const e = error as { code?: string; status?: number; name?: string } | null
  const tag = e?.code || (e?.status ? `HTTP ${e.status}` : '') || (e?.name && e.name !== 'Error' ? e.name : '')
  console.error('[GiftHub]', error)
  reportError(error)
  return `Something went wrong. Try again in a moment.${tag ? ` Code ${tag}.` : ''}`
}
