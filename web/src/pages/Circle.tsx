import { Link, useParams } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { GiveDateSheet } from '../components/Handoff'
import { EditItemSheet, ViewItemSheet } from '../components/ItemSheet'
import { ItemsSkeleton, ItemsView, ListTools } from '../components/ItemViews'
import { useDismissed, useStoredView } from '../lib/view'
import { EmptyState, Page } from '../components/Page'
import { SlidingPill } from '../components/SlidingPill'
import { Avatar, Button, LoadError, LockIcon, Notice, Panel } from '../components/ui'
import { useUserId } from '../lib/auth'
import { friendlyError } from '../lib/errors'
import { inviteLink } from '../lib/invite'
import { dayLabel, useCircleClaims, useClaimSignals, useSetClaim, type Claim, type ClaimStatus } from '../lib/claims'
import { useCircleItems, useMyItems, useShareMyItems } from '../lib/items'
import { circleTitle, isCodeExpired, roleLabel, useCircle, useMyCircles, useProfile, useSetCircleKind, type Circle, type Member } from '../lib/queries'
import { useToast } from '../lib/toast'
import { applyFilter, defaultFilter, type Item, type ListFilter } from '../lib/wishlist'

const firstName = (name: string) => name.split(/\s+/)[0] || name

export function CirclePage() {
  const { circleId } = useParams({ strict: false }) as { circleId?: string }
  const uid = useUserId()
  const q = useCircle(circleId)
  const circleItems = useCircleItems(circleId)
  const mine = useMyItems()
  const circles = useMyCircles()
  const profile = useProfile()
  const share = useShareMyItems()
  const claims = useCircleClaims(circleId)
  const setClaim = useSetClaim(circleId ?? 'none')
  useClaimSignals(circleId)
  const toast = useToast()
  const [who, setWho] = useState<string | null>(null)
  const [filter, setFilter] = useState<ListFilter>(defaultFilter)
  const [view, setView] = useStoredView()
  const [viewing, setViewing] = useState<Item | null>(null)
  const [editing, setEditing] = useState<{ item: Item | null } | null>(null)
  const [dating, setDating] = useState<Item | null>(null)
  // One claim at a time, even for taps that land before the next render.
  const claiming = useRef(false)

  if (q.isPending) return <ItemsSkeleton view={view} />
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />
  if (!q.data) {
    return (
      <Page title="Circle not found">
        <EmptyState title="You’re not in this Circle.">
          It may have been deleted, or you were removed.{' '}
          <Link to="/circles" className="font-semibold text-plum underline underline-offset-3">
            See your Circles
          </Link>
          .
        </EmptyState>
      </Page>
    )
  }

  const { circle, members } = q.data
  const me = members.find((m) => m.user_id === uid)
  const others = members.filter((m) => m.user_id !== uid)
  const couple = circle.kind === 'couple'
  const partner = couple ? others[0] : undefined
  const title = circleTitle(circle, members, uid)
  // Who your wishes are shared with, in a sentence: "Maya" in a couple Circle, else the Circle's name.
  const sharedWith = couple ? (partner ? firstName(partner.display_name) : 'your partner') : title
  // Older Circles of two or fewer are asked once whether they're a couple.
  const askKind = !couple && !circle.kind_confirmed && members.length <= 2 && me?.role === 'owner'
  const tabs = [...others, ...(me ? [me] : [])]
  const selected = tabs.find((m) => m.user_id === who) ?? tabs[0]
  const isMe = selected?.user_id === uid

  const myAll = mine.data ?? []
  const myHere = myAll.filter((i) => i.circle_ids.includes(circle.id))
  const notHere = myAll.length - myHere.length
  const listFor = (id: string) => (id === uid ? myHere : (circleItems.data ?? []).filter((i) => i.owner_id === id))
  const all = selected ? listFor(selected.user_id) : []
  const shown = applyFilter(all, filter)
  const loading = isMe ? mine.isPending : circleItems.isPending
  const loadError = isMe ? mine.error : circleItems.error
  const clearFilters = () => setFilter((f) => ({ ...defaultFilter, sort: f.sort }))

  async function claim(item: Item, status: ClaimStatus | null) {
    if (claiming.current) return
    claiming.current = true
    const owner = firstName(members.find((m) => m.user_id === item.owner_id)?.display_name ?? '') || 'They'
    const wasBought = claims.data?.[item.id]?.status === 'bought'
    try {
      await setClaim.mutateAsync({ itemId: item.id, status })
      toast(status === 'reserved' ? `${couple ? 'Noted' : 'Reserved'}. ${owner} won’t see this.` : status === 'bought' ? `Wrapped. ${owner} won’t see this.` : 'Claim removed.')
      // Just bought: ask when it'll be given, so GiftHub can check in afterwards.
      if (status === 'bought' && !wasBought) setDating(item)
    } catch (err) {
      toast(friendlyError(err))
    } finally {
      claiming.current = false
    }
  }

  return (
    <Page
      title={title}
      kicker={couple && <CouplePair me={me} partner={partner} />}
      lead={
        couple
          ? partner
            ? `Just the two of you. ${firstName(partner.display_name)} sees the wishes you share here, and you see theirs.`
            : 'Just you so far. Share the code below with your partner.'
          : others.length
            ? `With ${others.map((m) => m.display_name).join(', ')}.`
            : 'Just you so far. Invite someone below.'
      }
    >
      {askKind && <AskKind circle={circle} />}
      <div className="mt-4">
        <Link
          to="/circles/$circleId/settings"
          params={{ circleId: circle.id }}
          className="text-small font-semibold text-plum-soft underline underline-offset-3 hover:text-plum"
        >
          Circle settings
        </Link>
      </div>

      {selected && (
        <section aria-label="Lists" className="mt-6">
          <div
            role="tablist"
            aria-label="Whose list"
            className={
              couple
                ? 'relative inline-flex gap-1 rounded-full bg-print p-1 shadow-[inset_0_0_0_1.5px_var(--color-edge)]'
                : 'relative -mx-4 -my-[5px] flex gap-1.5 overflow-x-auto px-4 py-[5px] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0'
            }
          >
            <SlidingPill active='[aria-selected="true"]' watch={selected.user_id} />
            {tabs.map((m) => (
              <button
                key={m.user_id}
                role="tab"
                type="button"
                aria-selected={m.user_id === selected.user_id}
                onClick={() => {
                  setWho(m.user_id)
                  clearFilters()
                }}
                className={`${couple ? 'h-[34px]' : 'h-[38px]'} tap relative shrink-0 rounded-full px-4 font-semibold text-plum-soft transition-colors duration-200 hover:bg-blush-deep aria-selected:text-white aria-selected:hover:bg-transparent`}
              >
                {m.user_id === uid ? 'Your list' : couple ? `${firstName(m.display_name)}’s list` : firstName(m.display_name)}
                <span className="ml-1.5 opacity-75">{listFor(m.user_id).length}</span>
              </button>
            ))}
          </div>

          <div role="tabpanel" aria-label={isMe ? 'Your list' : `${selected.display_name}’s list`}>
            {isMe && notHere > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-panel bg-print px-4 py-3">
                <p className="text-small text-plum-soft">
                  {notHere === 1 ? '1 of your wishes isn’t' : `${notHere} of your wishes aren’t`} shared with {sharedWith}.
                </p>
                <Button
                  variant="ghost"
                  className="h-[34px]! text-small"
                  busy={share.isPending}
                  onClick={async () => {
                    try {
                      const n = await share.mutateAsync(circle.id)
                      toast(n === 1 ? '1 wish shared.' : `${n} wishes shared.`)
                    } catch (err) {
                      toast(friendlyError(err))
                    }
                  }}
                >
                  Share {notHere === 1 ? 'it' : 'them all'}
                </Button>
              </div>
            )}

            {loading ? (
              <ItemsSkeleton view={view} />
            ) : loadError ? (
              <LoadError error={loadError} onRetry={() => (isMe ? mine.refetch() : circleItems.refetch())} />
            ) : all.length === 0 ? (
              <EmptyState
                title={isMe ? `You haven’t shared any wishes with ${sharedWith} yet.` : `${firstName(selected.display_name)} hasn’t shared any wishes here yet.`}
              >
                {isMe ? (
                  <>
                    <button type="button" className="font-semibold text-plum underline underline-offset-3" onClick={() => setEditing({ item: null })}>
                      Add a wish
                    </button>{' '}
                    and it will show up here.
                  </>
                ) : (
                  `When they add some and share them with ${couple ? 'you' : 'this Circle'}, they’ll show up here.`
                )}
              </EmptyState>
            ) : (
              <>
                <ListHint isMe={isMe} name={firstName(selected.display_name)} couple={couple} />
                <ListTools items={all} filter={filter} onFilter={setFilter} view={view} onView={setView} couple={couple} />
                {shown.length ? (
                  <ItemsView
                    items={shown}
                    view={view}
                    claims={isMe ? undefined : (claims.data ?? {})}
                    onOpen={isMe ? undefined : setViewing}
                    slot={(item) =>
                      isMe ? (
                        <Button variant="ghost" className="h-[34px]! px-3.5! text-small" onClick={() => setEditing({ item })}>
                          Edit
                        </Button>
                      ) : (
                        <ClaimSlot
                          claim={claims.data?.[item.id] ?? null}
                          loading={claims.isPending}
                          saving={setClaim.isPending && setClaim.variables?.itemId === item.id}
                          couple={couple}
                          onClaim={(status) => claim(item, status)}
                          onDate={() => setDating(item)}
                        />
                      )
                    }
                  />
                ) : (
                  <EmptyState title="Nothing matches these filters.">
                    <button type="button" className="font-semibold text-plum underline underline-offset-3" onClick={clearFilters}>
                      Clear filters
                    </button>{' '}
                    to see the whole list.
                  </EmptyState>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {couple ? (
        !partner && (
          <div className="mt-10 max-w-[440px]">
            <InvitePanel circle={circle} couple />
          </div>
        )
      ) : (
      <div className="mt-10 grid gap-4 md:grid-cols-[1fr_1fr]">
        <InvitePanel circle={circle} />
        <Panel>
          <h2 className="font-extrabold">Members</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {members.map((m) => (
              <li key={m.user_id} className="flex items-center gap-3">
                <Avatar name={m.display_name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {m.display_name}
                    {m.user_id === me?.user_id && <span className="font-normal text-plum-soft"> (you)</span>}
                  </span>
                  <span className="text-small text-plum-soft">{roleLabel[m.role]}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      )}

      {viewing && (
        <ViewItemSheet
          item={viewing}
          ownerName={firstName(members.find((m) => m.user_id === viewing.owner_id)?.display_name ?? 'Their')}
          onClose={() => setViewing(null)}
        />
      )}
      {dating && (
        <GiveDateSheet
          itemId={dating.id}
          title={dating.title}
          ownerName={members.find((m) => m.user_id === dating.owner_id)?.display_name ?? 'them'}
          current={claims.data?.[dating.id]?.giveOn ?? null}
          circleId={circle.id}
          onClose={() => setDating(null)}
        />
      )}
      {editing && (
        <EditItemSheet item={editing.item} circles={circles.data ?? []} userCurrency={profile.data?.currency?.trim() || 'USD'} onClose={() => setEditing(null)} />
      )}
    </Page>
  )
}

/** The fixed-height claim slot on someone else's wish. */
export function ClaimSlot({
  claim,
  loading,
  saving = false,
  onClaim,
  onDate,
  couple = false,
}: {
  claim: Claim | null
  loading: boolean
  /** A claim on this wish is being saved: no second tap until it lands. */
  saving?: boolean
  /** A couple plans gifts rather than reserving them. */
  couple?: boolean
  onClaim: (status: ClaimStatus | null) => void
  onDate: () => void
}) {
  if (loading) return null
  if (claim && !claim.mine) {
    const who = firstName(claim.giverName ?? '') || 'Someone'
    return (
      <span className="truncate text-small font-semibold text-plum-soft">
        {claim.status === 'reserved' ? (couple ? `${who} plans to get this` : `Reserved by ${who}`) : `Bought by ${who}`}
      </span>
    )
  }
  if (!claim)
    return (
      <>
        <Button className="h-[34px]! px-3.5! text-small" disabled={saving} onClick={() => onClaim('reserved')}>
          {couple ? 'Plan to get' : 'Reserve'}
        </Button>
        <Button variant="text" disabled={saving} onClick={() => onClaim('bought')}>
          I bought it
        </Button>
      </>
    )
  return (
    <>
      <span className="text-small font-extrabold text-ribbon-deep">{claim.status === 'reserved' ? (couple ? 'Planning to get this' : 'Reserved by you') : 'Bought by you'}</span>
      {claim.status === 'reserved' ? (
        <Button variant="text" disabled={saving} onClick={() => onClaim('bought')}>
          Mark bought
        </Button>
      ) : (
        <Button variant="text" disabled={saving} onClick={onDate}>
          {claim.giveOn ? `Giving ${dayLabel(claim.giveOn, 'short')}` : 'Add date'}
        </Button>
      )}
      <Button variant="text" disabled={saving} onClick={() => onClaim(null)}>
        Undo
      </Button>
    </>
  )
}

/** Shown once each: how claiming works (someone else's list) and that claims stay hidden (your own). */
function ListHint({ isMe, name, couple }: { isMe: boolean; name: string; couple: boolean }) {
  const [claimSeen, dismissClaim] = useDismissed('claim-hint')
  // Same key as My list's note: dismissing it in one place hides it in both.
  const [ownerSeen, dismissOwner] = useDismissed('owner-privacy')
  if (isMe ? ownerSeen : claimSeen) return null
  return (
    <div className="mt-5">
      <Notice>
        <LockIcon />
        {isMe ? (
          <>
            <strong className="font-extrabold">You won’t see who is buying what.</strong> Claims on your wishes stay hidden until you mark one received.
          </>
        ) : (
          <>
            <strong className="font-extrabold">{name} won’t see this.</strong> Tap “{couple ? 'Plan to get' : 'Reserve'}” for something you mean to buy, or “I bought it” once you have.
            {couple ? '' : ' Others here only see that it’s taken.'}
          </>
        )}{' '}
        <button type="button" onClick={isMe ? dismissOwner : dismissClaim} className="font-semibold underline underline-offset-3 hover:text-plum">
          Got it
        </button>
      </Notice>
    </div>
  )
}

function InvitePanel({ circle, couple = false }: { circle: Circle; couple?: boolean }) {
  const toast = useToast()
  const profile = useProfile()
  const link = inviteLink(circle.invite_code, profile.data?.display_name)
  const expired = isCodeExpired(circle.invite_expires_at)

  async function share() {
    const text = circle.name ? `Join “${circle.name}” on GiftHub. Code: ${circle.invite_code}` : `Join my couple Circle on GiftHub. Code: ${circle.invite_code}`
    if (navigator.share) {
      try {
        await navigator.share({ title: couple ? 'Join my couple Circle on GiftHub' : 'Join my Circle on GiftHub', text, url: link })
        return
      } catch (err) {
        if ((err as DOMException).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      toast('Invite link copied.')
    } catch {
      toast('Copy the link below to share it.')
    }
  }

  return (
    <Panel>
      <h2 className="font-extrabold">{couple ? 'Invite your partner' : 'Invite people'}</h2>
      <p className="mt-1 text-small text-plum-soft">
        {couple ? 'The first person to use this code joins, then it closes.' : 'Anyone with this code or link joins straight away.'}
      </p>
      <p className="mt-4 text-[32px] leading-none font-extrabold tracking-[0.12em] tabular-nums" aria-label={`Invite code ${circle.invite_code.split('').join(' ')}`}>
        {circle.invite_code}
      </p>
      <p className="mt-2 text-small text-plum-soft">
        {expired
          ? 'This code has expired. Get a new one in Circle settings.'
          : circle.invite_expires_at
            ? `Works until ${new Date(circle.invite_expires_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.`
            : 'This code doesn’t expire.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={share} disabled={expired}>
          Share invite
        </Button>
      </div>
      <p className="mt-3 truncate text-small text-plum-soft select-all">{link}</p>
    </Panel>
  )
}

/** Two overlapping faces above a couple Circle's title. */
function CouplePair({ me, partner }: { me?: Member; partner?: Member }) {
  return (
    <div className="mb-3 flex" aria-hidden="true">
      <span className="rounded-full ring-3 ring-blush">
        <Avatar name={me?.display_name || 'You'} size={40} />
      </span>
      <span className="-ml-2.5 rounded-full ring-3 ring-blush">
        {partner ? (
          <Avatar name={partner.display_name} size={40} />
        ) : (
          <span className="grid size-10 place-items-center rounded-full border-[1.5px] border-dashed border-edge bg-print font-extrabold text-plum-soft">?</span>
        )}
      </span>
    </div>
  )
}

/** Asked once, to the owner of an older Circle of two or fewer. */
function AskKind({ circle }: { circle: Circle }) {
  const setKind = useSetCircleKind()
  const toast = useToast()
  const [choice, setChoice] = useState<'couple' | 'group' | null>(null)
  async function answer(kind: 'couple' | 'group') {
    setChoice(kind)
    try {
      await setKind.mutateAsync({ id: circle.id, kind })
      toast(kind === 'couple' ? 'It’s a couple Circle now.' : 'Kept as a group.')
    } catch (err) {
      toast(friendlyError(err))
    }
  }
  return (
    <div className="mt-5 flex max-w-[720px] flex-wrap items-center gap-x-4 gap-y-2.5 rounded-panel bg-print px-4 py-3.5">
      <p className="min-w-0 flex-[1_1_260px]">
        <strong className="font-extrabold">Is this Circle just the two of you?</strong>{' '}
        <span className="text-plum-soft">A couple Circle stays at two people and is set up for gifts between you.</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button className="h-[34px]! px-3.5! text-small" busy={setKind.isPending && choice === 'couple'} disabled={setKind.isPending} onClick={() => answer('couple')}>
          Yes, make it a couple Circle
        </Button>
        <Button variant="text" disabled={setKind.isPending} onClick={() => answer('group')}>
          No, keep it a group
        </Button>
      </div>
    </div>
  )
}
