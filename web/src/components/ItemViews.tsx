import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { isTaggedAmazon, storeLink } from '../lib/affiliate'
import type { Claim } from '../lib/claims'
import { useProfile } from '../lib/queries'
import { useHeartPop, useListMotion } from '../lib/motion'
import type { ViewMode } from '../lib/view'
import { SlidingPill } from './SlidingPill'
import { formatPrice, priorityBand, type PriorityBand } from '../lib/format'
import { dateStamp, heartCount, occasionLabel, SORTS, storeOf, tintFor, usedOccasions, type Item, type ListFilter, type SortKey } from '../lib/wishlist'

export function Hearts({ priority, className = '', pop = false }: { priority: number; className?: string; /** Pop as they fill (the priority picker). */ pop?: boolean }) {
  const on = heartCount(priority)
  const band = priorityBand(priority)
  const ref = useHeartPop(pop ? on : 0)
  return (
    <span ref={ref} role="img" aria-label={`${band}, priority ${priority} of 10`} title={band} className={`flex items-center gap-0.5 ${className}`}>
      {[1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 16 16" aria-hidden="true" className={`size-[13px] ${i <= on ? 'text-ribbon-deep' : 'text-heart-off'}`}>
          <path d="M8 14S1.5 10 1.5 5.6A3.4 3.4 0 0 1 8 4a3.4 3.4 0 0 1 6.5 1.6C14.5 10 8 14 8 14z" fill="currentColor" />
        </svg>
      ))}
    </span>
  )
}

/** Line drawing for wishes without a photo. */
function GiftArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 80" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <rect x="34" y="32" width="52" height="38" rx="5" />
      <path d="M30 24h60v10H30zM60 24v46" />
      <path d="M60 24c-6-12-20-12-20-4s14 4 20 4c6 0 20 4 20-4s-14-8-20 4z" />
    </svg>
  )
}

const BOW = 'M22 15C15 3 3 2 4 10s10 7 18 5c8 2 17 3 18-5S29 3 22 15z'

/**
 * The claim as drawn, set straight on the frame so CSS transitions run. A plan hangs a
 * paper gift tag with the planner's initial on the print's corner. Buying wraps the ribbon,
 * with the booth flash. A gift already given shows the whole wrap. A frame always
 * starts unwrapped and animates into its state; it is never drawn already wrapped.
 * The flash plays only when a purchase lands while the frame is shown.
 */
function wrapFor(claim: Claim | null | undefined): 'reserved' | 'bought' | 'given' | null {
  if (!claim) return null
  if (claim.status === 'bought') return 'bought'
  return claim.given ? 'given' : 'reserved'
}

function useWrap(claim: Claim | null | undefined, frame: RefObject<HTMLDivElement | null>, flash: RefObject<HTMLSpanElement | null>) {
  const wrap = wrapFor(claim)
  const settled = useRef(false)
  const was = useRef<string | null>(null)
  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    if (!settled.current) {
      void el.offsetWidth // settle the unwrapped style so the change below transitions
      settled.current = true
    } else if (wrap === 'bought' && was.current !== 'bought' && flash.current) {
      flash.current.classList.remove('go')
      void flash.current.offsetWidth
      flash.current.classList.add('go')
    }
    // What it was before, so a plan turning into a purchase can hand its tag over to the bow.
    if (was.current && was.current !== wrap) el.setAttribute('data-from', was.current)
    else el.removeAttribute('data-from')
    was.current = wrap
    if (wrap) el.setAttribute('data-wrap', wrap)
    else el.removeAttribute('data-wrap')
  }, [wrap, frame, flash])
}

/** A plan to get this: a paper tag on a tomato string, with the planner's initial (yours, or another giver's). */
function GiftTag({ claim }: { claim: Claim | null }) {
  const { data: profile } = useProfile()
  const name = claim?.giverName ?? (claim?.mine ? profile?.display_name : null)
  const initial = name?.trim()[0]?.toUpperCase() ?? ''
  return (
    <svg className="gift-tag" viewBox="0 0 36 58" aria-hidden="true">
      <path d="M18 0v15" stroke="var(--color-ribbon)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6 23 18 12l12 11v30a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="#fff" />
      <circle cx="18" cy="20" r="2.4" fill="var(--color-blush-deep)" />
      <path d="M18 15v3" stroke="var(--color-ribbon)" strokeWidth="2.4" strokeLinecap="round" />
      {initial && (
        <text x="18" y="44" textAnchor="middle">
          {initial}
        </text>
      )}
    </svg>
  )
}

export function Photo({ item, size = 'frame', claim }: { item: Item; size?: 'frame' | 'thumb' | 'sheet'; claim?: Claim | null }) {
  const [broken, setBroken] = useState(false)
  const showImg = item.image_url && !broken
  const thumb = size === 'thumb'
  const frame = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLSpanElement>(null)
  useWrap(claim, frame, flash)
  return (
    <div
      ref={frame}
      className={`@container relative grid aspect-square place-items-center overflow-hidden ${thumb ? 'thumb w-12 rounded-print' : 'rounded-photo'}`}
      style={{ background: tintFor(item.id) }}
    >
      {showImg ? (
        <img
          src={item.image_url!}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="photo-art size-[86%] object-contain mix-blend-multiply"
        />
      ) : (
        <GiftArt className={`photo-art ${thumb ? 'w-[74%]' : 'w-[60%]'} text-plum`} />
      )}
      {item.original_price !== null && item.price !== null && item.price < item.original_price && !thumb && (
        <span className="absolute top-[7px] left-[7px] rounded-full bg-sky-wash px-[9px] py-0.5 text-small font-extrabold text-sky-ink">Sale</span>
      )}
      {claim !== undefined && (
        <span className="ribbon" aria-hidden="true">
          <svg className="bow" viewBox="0 0 44 30">
            <path d={BOW} fill="currentColor" />
            <path d="M22 15l-7 13M22 15l7 13" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            <circle cx="22" cy="15" r="4.5" fill="#fff" opacity=".3" />
          </svg>
        </span>
      )}
      {claim !== undefined && <GiftTag claim={claim} />}
      {size === 'frame' && (
        <span
          className="date-imprint absolute right-2 bottom-1.5 z-[1] text-small font-semibold tracking-[0.08em] text-stamp tabular-nums"
          aria-label={`Added ${new Date(item.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`}
        >
          {dateStamp(item.created_at)}
        </span>
      )}
      {claim !== undefined && <span ref={flash} className="booth-flash" aria-hidden="true" />}
    </div>
  )
}

export function Price({ item, className = '' }: { item: Item; className?: string }) {
  if (item.price === null) return <span className={`text-small text-plum-soft ${className}`}>No price</span>
  const was = item.original_price !== null && item.original_price > item.price
  return (
    <span className={`flex min-w-0 flex-col leading-tight font-extrabold tabular-nums ${className}`}>
      <span>
        {was && <span className="sr-only">now </span>}
        {formatPrice(item.price, item.currency)}
      </span>
      {was && (
        <s className="text-small font-normal text-plum-soft">
          <span className="sr-only">was </span>
          {formatPrice(item.original_price!, item.currency)}
        </s>
      )}
    </span>
  )
}

function Title({ item, className = '' }: { item: Item; className?: string }) {
  const text = <span className="line-clamp-3">{item.title}</span>
  return (
    <h3 className={`leading-tight font-semibold ${className}`}>
      {item.url ? (
        <a href={storeLink(item.url)} target="_blank" rel="noopener noreferrer" className="hover:underline hover:decoration-[1.5px] hover:underline-offset-3">
          {text}
          <span className="sr-only"> (opens the store)</span>
        </a>
      ) : (
        text
      )}
    </h3>
  )
}

const store = (item: Item) => item.domain ?? storeOf(item.url) ?? 'No link'
const occasionsText = (item: Item) => item.occasions.map(occasionLabel).join(', ')

type ViewProps = {
  items: Item[]
  slot: (item: Item) => ReactNode
  /** Givers' view only: claims on these wishes. Leave out on an owner's own list. */
  claims?: Record<string, Claim>
  /** Makes the photo open the wish's details. */
  onOpen?: (item: Item) => void
}

function OpenPhoto({ item, size, claims, onOpen }: { item: Item; size: 'frame' | 'thumb' } & Pick<ViewProps, 'claims' | 'onOpen'>) {
  const photo = <Photo item={item} size={size} claim={claims ? (claims[item.id] ?? null) : undefined} />
  if (!onOpen) return photo
  return (
    <button type="button" onClick={() => onOpen(item)} className="block w-full cursor-pointer rounded-photo text-left" aria-label={`Details: ${item.title}`}>
      {photo}
    </button>
  )
}

/** Strip view: one white print per wish. `slot` fills the fixed-height action area. */
export function ItemStrip({ items, slot, claims, onOpen }: ViewProps) {
  const list = useListMotion(items.map((i) => i.id))
  return (
    <ul ref={list} className="grid grid-cols-2 gap-x-3 gap-y-3.5 sm:grid-cols-[repeat(auto-fill,minmax(204px,1fr))] sm:gap-x-[18px] sm:gap-y-[22px]">
      {items.map((item) => (
        <li key={item.id} data-id={item.id} className="flex min-w-0 flex-col rounded-print bg-print px-[7px] pt-[7px] shadow-[0_1px_2px_rgba(59,29,63,.08)] sm:px-2 sm:pt-2">
          <OpenPhoto item={item} size="frame" claims={claims} onOpen={onOpen} />
          <div className="flex flex-1 flex-col gap-1 px-[3px] pt-2.5 pb-3">
            <span className="truncate text-small text-plum-soft">{store(item)}</span>
            <Title item={item} />
            <div className="mt-0.5 flex items-start justify-between gap-2">
              <Price item={item} />
              <Hearts priority={item.priority} className="h-[1.25em] shrink-0" />
            </div>
            {item.occasions.length > 0 && <span className="text-small text-plum-soft">{occasionsText(item)}</span>}
            <div className="mt-auto flex min-h-12 flex-wrap items-center gap-1.5 pt-2">{slot(item)}</div>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** List view: dense rows in one white panel. */
export function ItemList({ items, slot, claims, onOpen }: ViewProps) {
  const list = useListMotion(items.map((i) => i.id))
  return (
    <ul ref={list} className="rounded-panel bg-print px-3 py-0.5 sm:px-3.5 sm:py-1">
      {items.map((item) => (
        <li
          key={item.id}
          data-id={item.id}
          className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 border-b border-blush py-2 last:border-b-0 md:grid-cols-[48px_minmax(0,1fr)_110px_70px_268px]"
        >
          <OpenPhoto item={item} size="thumb" claims={claims} onOpen={onOpen} />
          <div className="min-w-0">
            <span className="block truncate text-small text-plum-soft">{store(item)}</span>
            <Title item={item} className="text-small [&_.line-clamp-3]:line-clamp-2" />
          </div>
          <Price item={item} className="text-small" />
          <Hearts priority={item.priority} className="hidden md:flex" />
          <div className="col-start-2 col-end-[-1] flex min-h-[34px] flex-wrap items-center gap-1.5 md:col-auto md:justify-end">{slot(item)}</div>
        </li>
      ))}
    </ul>
  )
}

const chip =
  'tap h-[34px] shrink-0 rounded-full px-[13px] text-small font-semibold text-plum shadow-[inset_0_0_0_1.5px_var(--color-edge)] hover:shadow-[inset_0_0_0_1.5px_var(--color-plum-soft)] aria-pressed:bg-print aria-pressed:shadow-[inset_0_0_0_1.5px_var(--color-plum)]'
const pill =
  'h-[34px] pointer-coarse:h-11 rounded-full bg-print pl-3.5 text-small font-semibold text-plum shadow-[inset_0_0_0_1.5px_var(--color-edge)]'

/** Occasion chips, priority and price filters, sort, and the Strip/List control. */
export function ListTools({
  items,
  filter,
  onFilter,
  view,
  onView,
  couple = false,
}: {
  items: Item[]
  filter: ListFilter
  onFilter: (f: ListFilter) => void
  view: ViewMode
  onView: (v: ViewMode) => void
  /** In a couple Circle, Anniversary and Valentine's Day come first. */
  couple?: boolean
}) {
  const occasions = usedOccasions(items, couple)
  const set = (patch: Partial<ListFilter>) => onFilter({ ...filter, ...patch })
  return (
    <div className="mt-4 mb-[22px] flex flex-wrap items-center gap-x-5 gap-y-3">
      {occasions.length > 0 && (
        <div role="group" aria-label="Occasion" className="-mx-4 -my-[5px] flex w-[calc(100%+32px)] gap-1.5 overflow-x-auto px-4 py-[5px] [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:px-0">
          <button type="button" className={chip} aria-pressed={filter.occasion === null} onClick={() => set({ occasion: null })}>
            All
          </button>
          {occasions.map((o) => (
            <button key={o} type="button" className={chip} aria-pressed={filter.occasion === o} onClick={() => set({ occasion: o })}>
              {occasionLabel(o)}
            </button>
          ))}
        </div>
      )}
      <div className="grid w-full grid-cols-2 gap-2.5 sm:ml-auto sm:flex sm:w-auto sm:items-center">
        <label className="sr-only" htmlFor="band">
          Priority
        </label>
        <select id="band" className={`${pill} select-pill min-w-0`} value={filter.band ?? ''} onChange={(e) => set({ band: (e.target.value || null) as PriorityBand | null })}>
          <option value="">Any priority</option>
          <option>Must have</option>
          <option>Would love</option>
          <option>Nice to have</option>
        </select>
        <label className="sr-only" htmlFor="sort">
          Sort
        </label>
        <select id="sort" className={`${pill} select-pill min-w-0`} value={filter.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="maxprice">
          Highest price
        </label>
        <input
          id="maxprice"
          inputMode="decimal"
          placeholder="Up to price"
          className={`${pill} min-w-0 px-3.5 placeholder:font-semibold placeholder:text-placeholder hover:shadow-[inset_0_0_0_1.5px_var(--color-plum-soft)] sm:w-[118px]`}
          value={filter.maxPrice ?? ''}
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d.]/g, '')
            set({ maxPrice: v === '' || Number.isNaN(Number(v)) ? null : Number(v) })
          }}
        />
        <ViewSwitch view={view} onView={onView} className="sm:inline-grid" />
      </div>
    </div>
  )
}

/** Strip or List, with the plum pill sliding between them. */
export function ViewSwitch({ view, onView, className = '' }: { view: ViewMode; onView: (v: ViewMode) => void; className?: string }) {
  return (
    <div role="group" aria-label="View" className={`relative grid h-[34px] grid-cols-2 self-center rounded-full bg-print p-[3px] shadow-[inset_0_0_0_1.5px_var(--color-edge)] pointer-coarse:h-11 ${className}`}>
      <SlidingPill active='[aria-pressed="true"]' watch={view} />
      {(['strip', 'list'] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => onView(v)}
          className="tap relative h-full rounded-full px-3 text-small font-semibold text-plum-soft transition-colors duration-200 hover:text-plum aria-pressed:text-white"
        >
          {v === 'strip' ? 'Strip' : 'List'}
        </button>
      ))}
    </div>
  )
}

const bone = 'rounded-full bg-blush'

/** Grey-pink stand-ins shaped like the real prints or rows while wishes load. */
export function ItemsSkeleton({ view }: { view: ViewMode }) {
  const label = <span className="sr-only">Loading wishes…</span>
  if (view === 'list')
    return (
      <div role="status" className="mt-4 motion-safe:animate-pulse">
        {label}
        <ul aria-hidden className="rounded-panel bg-print px-3 py-0.5 sm:px-3.5 sm:py-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-3.5 border-b border-blush py-2 last:border-b-0">
              <div className="aspect-square w-12 rounded-print bg-blush" />
              <div className="flex flex-col gap-2">
                <div className={`${bone} h-2.5 w-16`} />
                <div className={`${bone} h-3 ${i % 2 ? 'w-3/5' : 'w-4/5'}`} />
              </div>
              <div className={`${bone} h-3 w-12`} />
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <div role="status" className="mt-4 motion-safe:animate-pulse">
      {label}
      {/* Phone: two rows of two. Wider: exactly one full row, however many columns fit. */}
      <ul
        aria-hidden
        className="grid grid-cols-2 gap-x-3 gap-y-3.5 sm:auto-rows-[0] sm:grid-cols-[repeat(auto-fill,minmax(204px,1fr))] sm:grid-rows-[auto] sm:gap-x-[18px] sm:gap-y-0 sm:overflow-hidden sm:pb-1"
      >
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <li key={i} className={`flex-col rounded-print bg-print px-[7px] pt-[7px] shadow-[0_1px_2px_rgba(59,29,63,.08)] sm:px-2 sm:pt-2 ${i > 3 ? 'hidden sm:flex' : 'flex'}`}>
            <div className="aspect-square rounded-photo bg-blush" />
            <div className="flex flex-col gap-2 px-[3px] pt-3 pb-4">
              <div className={`${bone} h-2.5 w-14`} />
              <div className={`${bone} h-3 ${i % 2 ? 'w-2/3' : 'w-11/12'}`} />
              <div className={`${bone} mt-1 h-3 w-1/3`} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ItemsView({ view, ...props }: ViewProps & { view: ViewMode }) {
  // Wish titles open Amazon with GiftHub's Associates tag, so the disclosure sits right under the wishes
  // (Amazon's rules and India's ASCI ask for it near the link), and only when an Amazon wish is shown.
  const amazon = props.items.some((i) => isTaggedAmazon(i.url))
  return (
    <>
      {view === 'list' ? <ItemList {...props} /> : <ItemStrip {...props} />}
      {amazon && <p className="mt-6 text-center text-small text-plum-soft">GiftHub may earn a small commission on Amazon purchases, at no extra cost to you.</p>}
    </>
  )
}
