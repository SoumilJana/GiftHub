import { useQuery } from '@tanstack/react-query'
import { Page } from '../components/Page'
import { LoadError, Spinner } from '../components/ui'
import { useIsAdmin } from '../lib/admin'
import { supabase } from '../lib/supabase'

type Stats = {
  generated_at: string
  db_bytes: number
  totals: Record<
    | 'users' | 'active_7d' | 'active_30d' | 'new_7d' | 'unconfirmed' | 'circles' | 'memberships' | 'items' | 'items_7d'
    | 'reserved' | 'bought' | 'given' | 'bug_reports' | 'bug_reports_7d',
    number
  >
  signups: { day: string; users: number; items: number }[]
  stores: { domain: string; items: number }[]
  users: {
    id: string
    name: string | null
    email: string | null
    joined: string
    last_seen: string | null
    confirmed: boolean
    provider: string
    items: number
    circles: number
  }[]
}

// Supabase free plan limits (supabase.com/pricing), for the usage bars.
const FREE_DB_BYTES = 500 * 1024 * 1024
const FREE_MAU = 50_000

function useAdminStats() {
  return useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_stats')
      if (error) throw error
      return data as Stats
    },
    refetchOnWindowFocus: false,
  })
}

const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const fmtDay = (s: string | null) => (s ? day.format(new Date(s)) : '–')
function ago(s: string | null) {
  if (!s) return 'never'
  const mins = Math.round((Date.now() - new Date(s).getTime()) / 60000)
  if (mins < 60) return `${Math.max(mins, 1)} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 48) return `${hrs} h ago`
  return `${Math.round(hrs / 24)} days ago`
}
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0)} MB`

function Stat({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="rounded-panel bg-print px-4 py-3">
      <div className="text-small text-plum-soft">{label}</div>
      <div className="text-[28px] leading-tight font-extrabold tabular-nums">{value}</div>
      {note && <div className="text-small text-plum-soft">{note}</div>}
    </div>
  )
}

function Usage({ label, used, limit, show }: { label: string; used: number; limit: number; show: string }) {
  const pct = Math.min(100, (used / limit) * 100)
  return (
    <div>
      <div className="flex justify-between text-small">
        <span className="font-semibold">{label}</span>
        <span className="text-plum-soft tabular-nums">
          {show} · {pct < 1 ? '<1' : Math.round(pct)}%
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-edge/40">
        <div className={`h-full rounded-full ${pct > 80 ? 'bg-alert' : 'bg-plum'}`} style={{ width: `${Math.max(pct, 1)}%` }} />
      </div>
    </div>
  )
}

export function AdminPage() {
  const admin = useIsAdmin()
  const q = useAdminStats()

  if (admin.isPending || q.isPending) return <Spinner />
  if (!admin.data) {
    return (
      <Page title="Not available" lead="This page is only for the people who run GiftHub.">
        {null}
      </Page>
    )
  }
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />

  const s = q.data
  const t = s.totals
  const peak = Math.max(1, ...s.signups.map((d) => d.users))

  return (
    <Page title="Admin" lead={`Updated ${ago(s.generated_at)}. Only you can see this page.`}>
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Users" value={t.users} note={`${t.new_7d} new this week`} />
        <Stat label="Active, 7 days" value={t.active_7d} note={`${t.active_30d} in 30 days`} />
        <Stat label="Wishes" value={t.items} note={`${t.items_7d} added this week`} />
        <Stat label="Circles" value={t.circles} note={`${t.memberships} memberships`} />
        <Stat label="Reserved" value={t.reserved} />
        <Stat label="Bought" value={t.bought} note={`${t.given} given`} />
        <Stat label="Bug reports" value={t.bug_reports} note={`${t.bug_reports_7d} this week`} />
        <Stat label="Email not confirmed" value={t.unconfirmed} />
      </section>

      <section className="mt-8">
        <h2 className="font-extrabold">Sign-ups, last 30 days</h2>
        <div className="mt-3 flex h-28 items-end gap-[3px] rounded-panel bg-print px-3 pt-3 pb-2" role="img" aria-label="Sign-ups per day for the last 30 days">
          {s.signups.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${fmtDay(d.day)}: ${d.users} sign-ups, ${d.items} wishes`}>
              <div className="rounded-t-sm bg-plum" style={{ height: d.users ? `${(d.users / peak) * 100}%` : '2px', opacity: d.users ? 1 : 0.2 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-small text-plum-soft">
          <span>{fmtDay(s.signups[0]?.day ?? null)}</span>
          <span>Today</span>
        </div>
      </section>

      <section className="mt-8 grid gap-4 rounded-panel bg-print p-5">
        <h2 className="font-extrabold">Free plan</h2>
        <Usage label="Database" used={s.db_bytes} limit={FREE_DB_BYTES} show={`${mb(s.db_bytes)} of 500 MB`} />
        <Usage label="Monthly active users" used={t.active_30d} limit={FREE_MAU} show={`${t.active_30d} of 50,000`} />
        <p className="text-small text-plum-soft">
          Data transfer (5 GB a month) shows only in Supabase: Organization → Usage.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-extrabold">People</h2>
        <div className="mt-3 overflow-x-auto rounded-panel bg-print">
          <table className="w-full min-w-[640px] text-left text-small">
            <thead className="text-plum-soft">
              <tr>
                <th className="px-4 py-2 font-semibold">Name</th>
                <th className="px-4 py-2 font-semibold">Joined</th>
                <th className="px-4 py-2 font-semibold">Last seen</th>
                <th className="px-4 py-2 text-right font-semibold">Wishes</th>
                <th className="px-4 py-2 text-right font-semibold">Circles</th>
              </tr>
            </thead>
            <tbody>
              {s.users.map((u) => (
                <tr key={u.id} className="border-t border-edge/40">
                  <td className="px-4 py-2">
                    <div className="font-semibold">{u.name || '(no name)'}</div>
                    <div className="text-plum-soft">
                      {u.email}
                      {u.provider === 'google' ? ' · Google' : ''}
                      {!u.confirmed ? ' · not confirmed' : ''}
                    </div>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">{fmtDay(u.joined)}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{ago(u.last_seen)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{u.items}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{u.circles}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8 mb-4">
        <h2 className="font-extrabold">Top stores</h2>
        <ul className="mt-3 grid gap-1 rounded-panel bg-print px-4 py-3 text-small">
          {s.stores.map((st) => (
            <li key={st.domain} className="flex justify-between">
              <span>{st.domain}</span>
              <span className="text-plum-soft tabular-nums">{st.items}</span>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  )
}
