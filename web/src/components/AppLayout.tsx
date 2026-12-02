import { useLocation, useRouterState } from '@tanstack/react-router'
import { Redirect } from './Redirect'
import { useAuth } from '../lib/auth'
import { readPendingJoin } from '../lib/invite'
import { useProfile } from '../lib/queries'
import { AppShell } from './AppShell'
import { Spinner } from './ui'
import { LandingPage } from '../pages/Landing'

/** Signed-in area: sends signed-out people to sign-in, new people to Welcome, and finishes a pending join. */
export function AppLayout() {
  const { session, loading } = useAuth()
  const location = useLocation()
  const resolved = useRouterState({ select: (s) => s.resolvedLocation })
  const profile = useProfile()

  if (loading) return <Spinner full />
  // Signed-out visitors to the home page get the landing page (a Share-menu add still goes to sign-in).
  // Check both the shown address and the one being navigated to, so arriving at or leaving the landing page never trips the sign-in redirect below.
  const isHome = (l?: { pathname: string; searchStr: string }) => !!l && l.pathname === '/' && !l.searchStr
  if (!session && (isHome(location) || isHome(resolved))) return <LandingPage />
  if (!session) return <Redirect to="/sign-in" search={{ redirect: location.href }} />

  const pending = readPendingJoin()
  if (pending && profile.data?.display_name) return <Redirect to="/join/$code" params={{ code: pending }} />

  if (profile.data && !profile.data.display_name && location.pathname !== '/welcome') return <Redirect to="/welcome" />

  return <AppShell />
}
