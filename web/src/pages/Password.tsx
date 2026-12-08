import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import { AuthFrame } from '../components/AuthFrame'
import { useCaptcha } from '../components/Captcha'
import { Button, Notice, TextField } from '../components/ui'
import { useAuth } from '../lib/auth'
import { friendlyError } from '../lib/errors'
import { supabase } from '../lib/supabase'

export function ResetPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const captcha = useCaptcha()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await captcha.run(async (captchaToken) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          captchaToken,
          redirectTo: `${window.location.origin}/update-password`,
        })
        if (error) throw error
      })
      setSent(true)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame title="Reset your password" lead="We’ll email you a link to choose a new one.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {captcha.widget}
        {error && <Notice tone="alert">{error}</Notice>}
        {sent && <Notice>If there’s an account for {email}, a reset link is on its way.</Notice>}
        <Button type="submit" className="w-full" busy={busy}>
          {busy && captcha.checking ? 'Checking you’re a person…' : 'Send reset link'}
        </Button>
      </form>
      <Link to="/sign-in" className="mt-4 inline-block px-1 py-1.5 text-small text-plum-soft underline underline-offset-3 hover:text-plum">
        Back to sign in
      </Link>
    </AuthFrame>
  )
}

export function UpdatePasswordPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Supabase can ask for a code emailed to you before it changes a password (secure password change).
  const [askCode, setAskCode] = useState(false)
  const [code, setCode] = useState('')
  // A token_hash link works in any browser; a PKCE ?code link only in the one that asked for it.
  const [params] = useState(() => new URLSearchParams(window.location.search))
  const tokenHash = params.get('token_hash')
  const [verifying, setVerifying] = useState(!!tokenHash)
  const [linkError, setLinkError] = useState<string | null>(null)

  useEffect(() => {
    if (!tokenHash) return
    // Some in-app browsers (Gmail's, for one) let this request hang. No retry: the first may have
    // used the link up. If it does finish late, the session arrives and the form shows.
    const slow = window.setTimeout(() => {
      setLinkError('This browser couldn’t reach GiftHub. Copy the link from the email and open it in Chrome or Safari.')
      setVerifying(false)
    }, 15_000)
    supabase.auth
      .verifyOtp({ token_hash: tokenHash, type: 'recovery' })
      .then(({ error }) => {
        if (error) setLinkError(friendlyError(error))
      })
      .catch((err) => setLinkError(friendlyError(err)))
      .finally(() => {
        window.clearTimeout(slow)
        window.history.replaceState(null, '', window.location.pathname)
        setVerifying(false)
      })
    return () => window.clearTimeout(slow)
  }, [tokenHash])

  async function sendCode() {
    const { error } = await supabase.auth.reauthenticate()
    if (error) throw error
    setAskCode(true)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('Use a longer password: at least 8 characters.')
    if (askCode && code.trim().length < 6) return setError('Enter the 6-digit code from the email.')
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser(askCode ? { password, nonce: code.trim() } : { password })
      if (error) {
        if (error.code === 'reauthentication_needed' || /reauthentication/i.test(error.message)) return await sendCode()
        throw error
      }
      navigate({ to: '/', replace: true })
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading || verifying) return (
      <AuthFrame title="Opening your reset link…">
        <p className="text-plum-soft">One moment.</p>
      </AuthFrame>
    )

  if (!session) {
    const otherBrowser = params.has('code')
    return (
      <AuthFrame
        title="This link didn’t work"
        lead={
          linkError ??
          (otherBrowser
            ? 'Open the reset link in the same browser where you asked for it, or send a new one.'
            : 'This reset link has expired or was already used.')
        }
      >
        <Link to="/reset-password" className="font-semibold text-plum underline underline-offset-3">
          Send a new reset link
        </Link>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Choose a new password">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {askCode && (
          <>
            <Notice>To keep your account safe, we emailed you a 6-digit code. Enter it to save your new password.</Notice>
            <TextField
              label="Code from the email"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
              required
            />
          </>
        )}
        {error && <Notice tone="alert">{error}</Notice>}
        <Button type="submit" className="w-full" busy={busy}>
          Save password
        </Button>
        {askCode && (
          <Button
            variant="text"
            disabled={busy}
            onClick={async () => {
              setError(null)
              try {
                await sendCode()
              } catch (err) {
                setError(friendlyError(err))
              }
            }}
          >
            Send a new code
          </Button>
        )}
      </form>
    </AuthFrame>
  )
}
