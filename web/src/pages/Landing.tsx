import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GiftMark } from '../components/GiftMark'
import { loadTurnstile } from '../lib/turnstile'
import { Hearts, Photo, Price } from '../components/ItemViews'
import { PlusIcon } from '../components/NavIcons'
import { Avatar } from '../components/ui'
import type { Claim } from '../lib/claims'
import { markIntroSeen } from '../lib/intro'
import { isCalm } from '../lib/motion'
import type { Item } from '../lib/wishlist'

/** The product video, once it's made. Until then its section stays out of the page. */
const VIDEO_SRC: string | null = null

/** Made-up wishes for the pictures: real frames, never real data. */
const sample = (n: number, title: string, priority: number, price: number | null = null, currency = 'USD'): Item => ({
  id: `landing-${n}`,
  owner_id: 'landing',
  title,
  url: null,
  image_url: null,
  domain: 'shop.example',
  price,
  currency,
  original_price: null,
  priority,
  notes: null,
  created_at: new Date().toISOString(),
  occasions: [],
  circle_ids: [],
})

const LINK = 'shop.example/wireless-headphones'
const headphones = sample(1, 'Wireless headphones', 10, 7990, 'INR')
const fan = [sample(2, 'Film camera', 8, 129, 'USD'), sample(3, 'Wool scarf', 6, 45, 'EUR')]
const watch = sample(4, 'Leather watch', 8, 180, 'GBP')

/** Plays once when the element first comes into view (straight away in calm mode). */
function useSeen<T extends HTMLElement>(threshold = 0.45): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [seen, threshold])
  return [ref, seen]
}

function SignUp({ children = 'Make your list', className = '' }: { children?: ReactNode; className?: string }) {
  return (
    <Link
      to="/sign-in"
      search={{ mode: 'sign-up' }}
      onClick={markIntroSeen}
      className={`inline-flex h-[52px] items-center justify-center rounded-full bg-plum px-8 text-[17px] font-bold text-white transition-colors duration-150 hover:bg-plum-hover ${className}`}
    >
      {children}
    </Link>
  )
}

function SignIn() {
  return (
    <Link to="/sign-in" onClick={markIntroSeen} className="font-semibold underline decoration-[1.5px] underline-offset-4 hover:text-plum-hover">
      Sign in
    </Link>
  )
}

function Print({ item, claim, className = '', children }: { item: Item; claim?: Claim | null; className?: string; children?: ReactNode }) {
  return (
    <div className={`rounded-print bg-print px-2 pt-2 pb-3.5 shadow-[0_2px_6px_rgba(59,29,63,.12),0_14px_30px_-18px_rgba(59,29,63,.35)] ${className}`}>
      <Photo item={item} claim={claim} />
      <div className="flex flex-col gap-1 px-1 pt-2.5">
        <span className="text-small text-plum-soft">{item.domain}</span>
        <span className="leading-tight font-semibold">{item.title}</span>
        <div className="mt-0.5 flex items-start justify-between gap-2">
          <Price item={item} />
          <Hearts priority={item.priority} className="h-[1.25em] shrink-0" />
        </div>
        {children}
      </div>
    </div>
  )
}

/** The link typing into the paste box: starts as the page opens (finished at once in calm mode). */
function useTypedLink() {
  const [calm] = useState(isCalm)
  const [typed, setTyped] = useState(calm ? LINK.length : 0)
  useEffect(() => {
    if (calm) return
    let n = 0
    let t: ReturnType<typeof setTimeout>
    const step = () => {
      n += 1
      setTyped(n)
      if (n < LINK.length) t = setTimeout(step, 38)
    }
    t = setTimeout(step, 700)
    return () => clearTimeout(t)
  }, [calm])
  return typed
}

/** The app's + button and Link field, with the link typing in. */
function PasteField({ typed }: { typed: number }) {
  return (
    <div className="flex w-full max-w-[420px] items-center gap-2.5" aria-hidden="true">
      <span className="grid size-[50px] shrink-0 place-items-center rounded-full bg-plum text-white shadow-[0_3px_10px_rgba(59,29,63,0.28)]">
        <PlusIcon />
      </span>
      <span className="flex h-[50px] min-w-0 flex-1 items-center rounded-full bg-print px-5 shadow-[inset_0_0_0_1.5px_var(--color-edge)]">
        <span className="truncate">{LINK.slice(0, typed)}</span>
        {typed < LINK.length && <span className="landing-caret ml-px h-5 w-[1.5px] shrink-0 bg-plum" />}
      </span>
    </div>
  )
}

/**
 * The booth slot under the paste box: once the link is in and the slot is on screen,
 * the new print slides out and two older prints fan out behind it.
 */
function PrintSlot({ ready }: { ready: boolean }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.9)
  const [printed, setPrinted] = useState(false)
  useEffect(() => {
    if (!ready || !seen) return
    const t = setTimeout(() => setPrinted(true), isCalm() ? 0 : 250)
    return () => clearTimeout(t)
  }, [ready, seen])
  return (
    <div ref={ref} className="landing-demo mx-auto flex w-full max-w-[420px] flex-col items-center" data-printed={printed || undefined} aria-hidden="true">
      <div className="relative z-[2] h-2 w-[86%] rounded-full bg-plum" />
      <div className="relative -mt-1 h-[392px] w-full overflow-x-clip">
        <div className="absolute inset-x-0 top-0 h-full overflow-hidden px-4 pb-6">
          {fan.map((it, i) => (
            <div key={it.id} className="landing-fan absolute top-4 left-1/2 w-[188px]" style={{ ['--i' as string]: i === 0 ? -1 : 1 }}>
              <Print item={it} />
            </div>
          ))}
          <div className="landing-print-out relative z-[1] mx-auto w-[220px]">
            <Print item={headphones} />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Sharing from a store's app (Android): a product page, the phone's Share sheet, GiftHub tapped,
 * and the wish lands on your list. A generic store page, never a real store's look.
 */
function ShareDemo() {
  const [calm] = useState(isCalm)
  const [ref, seen] = useSeen<HTMLDivElement>(0.6)
  // 0: Share sheet up. 1: GiftHub tapped. 2: added to your list.
  // Calm mode: a still picture of the sheet with GiftHub picked.
  const [step, setStep] = useState(calm ? 1 : 0)
  useEffect(() => {
    if (calm || !seen) return
    const ts = [setTimeout(() => setStep(1), 900), setTimeout(() => setStep(2), 1500)]
    return () => ts.forEach(clearTimeout)
  }, [calm, seen])
  const targets = [
    { name: 'Messages', mark: null },
    { name: 'GiftHub', mark: <GiftMark size={30} /> },
    { name: 'Mail', mark: null },
    { name: 'Copy link', mark: null },
  ]
  return (
    <div ref={ref} className="share-demo mx-auto w-full max-w-[300px]" data-step={step} aria-hidden="true">
      <div className="relative h-[440px] overflow-hidden rounded-[32px] bg-print shadow-[inset_0_0_0_1.5px_var(--color-edge),0_2px_6px_rgba(59,29,63,.12),0_18px_36px_-20px_rgba(59,29,63,.4)]">
        {/* The store's product page, drawn plainly. */}
        <div className="px-4 pt-5">
          <div className="grid aspect-square place-items-center rounded-panel bg-[#FDEFE3]">
            <svg viewBox="0 0 120 80" className="w-[46%] text-plum opacity-70" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
              <rect x="34" y="32" width="52" height="38" rx="5" />
              <path d="M30 24h60v10H30zM60 24v46" />
              <path d="M60 24c-6-12-20-12-20-4s14 4 20 4c6 0 20 4 20-4s-14-8-20 4z" />
            </svg>
          </div>
          <p className="mt-3 font-semibold">Wireless headphones</p>
          <p className="font-extrabold tabular-nums">₹7,990</p>
        </div>

        {/* The phone's Share sheet. */}
        <div className="share-sheet absolute inset-x-0 bottom-0 rounded-t-[22px] bg-blush px-4 pt-3 pb-6 shadow-[0_-6px_20px_-10px_rgba(59,29,63,.35)]">
          <span className="mx-auto block h-1 w-9 rounded-full bg-plum-soft/40" />
          <p className="mt-3 text-small font-semibold">Share</p>
          <div className="mt-3 grid grid-cols-4 gap-1">
            {targets.map((t) => (
              <span key={t.name} className="flex flex-col items-center gap-1.5 text-[11px] font-semibold">
                <span className={`relative grid size-12 place-items-center rounded-full bg-print ${t.mark ? 'share-target' : ''}`}>
                  {t.mark}
                  {t.mark && step >= 1 && !calm && <span className="tab-tap absolute inset-0 rounded-full" />}
                </span>
                {t.name}
              </span>
            ))}
          </div>
        </div>

        {/* Where it ends up. */}
        <div className="share-done absolute inset-x-4 bottom-5 flex items-center gap-3 rounded-print bg-print p-2 shadow-[0_2px_6px_rgba(59,29,63,.12),0_14px_30px_-18px_rgba(59,29,63,.35)]">
          <span className="w-14 shrink-0">
            <Photo item={headphones} size="thumb" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-small font-semibold">Added to your list</span>
            <span className="truncate text-small text-plum-soft">Wireless headphones</span>
          </span>
        </div>
      </div>
    </div>
  )
}

/** The one big moment: the same wish on two screens. Yours gets wrapped; Maya's never changes. */
function TwoScreens() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.5)
  const [wrapped, setWrapped] = useState(false)
  useEffect(() => {
    if (!seen) return
    const t = setTimeout(() => setWrapped(true), isCalm() ? 0 : 500)
    return () => clearTimeout(t)
  }, [seen])
  const claim: Claim | null = wrapped ? { status: 'bought', mine: true } : null
  return (
    <div ref={ref} className="flex items-start justify-center gap-4 sm:gap-10">
      <figure className="flex w-[46%] max-w-[230px] flex-col items-center gap-3 sm:-rotate-2">
        <Print item={watch} claim={claim} className="w-full">
          <span className={`text-small font-semibold text-ribbon-deep transition-opacity duration-300 ${wrapped ? 'opacity-100 delay-1000' : 'opacity-0'}`}>Bought by you</span>
        </Print>
        <figcaption className="text-small font-semibold">
          What you see
        </figcaption>
      </figure>
      <figure className="flex w-[46%] max-w-[230px] flex-col items-center gap-3 sm:rotate-2">
        <Print item={watch} className="w-full">
          <span className="text-small text-plum-soft">On her list</span>
        </Print>
        <figcaption className="text-small font-semibold">
          What Maya sees
        </figcaption>
      </figure>
    </div>
  )
}

const CODE = 'K7QX3M'

/** One phone screen per view, snapped into place; ordinary sections on wider screens. */
const VIEW = 'snap-start flex min-h-dvh flex-col justify-center shell:min-h-0'

/** /, signed out: what GiftHub is, shown with the app's own pieces. */
export function LandingPage() {
  useEffect(() => {
    document.title = 'GiftHub: a wishlist where gifts stay a surprise'
    // Fetch the sign-in person check now so it is ready when they get there.
    loadTurnstile().catch(() => {})
  }, [])
  const typed = useTypedLink()
  return (
    // Phones: one screen per scroll, each view snapping into place. Wider screens scroll normally.
    <div className="relative h-dvh snap-y snap-mandatory overflow-x-clip overflow-y-auto shell:h-auto shell:snap-none shell:overflow-y-visible">
      <header className="absolute inset-x-0 top-0 z-10 mx-auto flex w-full max-w-[1180px] items-center justify-between px-5 pt-5 shell:px-10 shell:pt-7">
        <span className="flex items-center gap-2.5 text-[26px] leading-none font-extrabold tracking-[-0.03em]">
          <GiftMark size={34} />
          GiftHub
        </span>
        <SignIn />
      </header>

      <main>
        {/* Opening: the offer on one side, the app adding a wish on the other. */}
        <section className="mx-auto grid w-full max-w-[1180px] items-center px-5 shell:grid-cols-[1fr_440px] shell:gap-16 shell:px-10 shell:pt-36 shell:pb-24">
          <div className="flex max-w-[560px] snap-start flex-col pt-[76px] shell:p-0">
            <h1 className="text-[clamp(40px,7vw,72px)] leading-[0.98] font-extrabold tracking-[-0.035em] text-balance">A wishlist where gifts stay a surprise.</h1>
            <p className="mt-4 max-w-[46ch] text-[16px] leading-normal text-plum-soft shell:mt-5 shell:text-[19px] shell:leading-relaxed">
              Paste a link from any store and GiftHub fills in the photo, name and price. Share your list with your partner, friends or family. They claim gifts in secret, and your screen never changes.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 shell:mt-8 shell:gap-y-4">
              <SignUp />
              <span className="text-plum-soft">
                Free, no ads. Have an account? <SignIn />
              </span>
            </div>
            {/* Phones: the paste box closes the first screen, and the next screen pulls the print out of the slot under it. */}
            <div className="relative mt-7 shell:hidden">
              {/* The second phone screen: snaps so this paste box sits a third of the way down, with the print sliding out below. */}
              <span className="absolute top-[-33dvh] h-px w-px snap-start" aria-hidden="true" />
              <PasteField typed={typed} />
            </div>
          </div>
          <div className="flex flex-col pt-6 pb-12 shell:p-0">
            <div className="mb-6 hidden w-full justify-center shell:flex">
              <PasteField typed={typed} />
            </div>
            <PrintSlot ready={typed >= LINK.length} />
            <p className="mt-4 text-center text-display leading-[1.05] font-extrabold tracking-[-0.03em] text-balance shell:hidden">The photo, name and price fill in.</p>
          </div>
        </section>

        {/* Sharing from a store's app. */}
        <section className={`${VIEW} mx-auto w-full max-w-[1180px] gap-10 px-5 py-10 shell:grid shell:grid-cols-[1fr_1fr] shell:items-center shell:gap-16 shell:px-10 shell:pb-28`}>
          <div className="max-w-[480px]">
            <h2 className="text-display leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">Or share it straight from the shop.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-plum-soft">
              Browsing in Amazon, Flipkart or any shopping app? Tap Share on the product and pick GiftHub. The wish lands on your list with its photo, name and price.
            </p>
            <p className="mt-4 text-small text-plum-soft">On Android, once GiftHub is installed from your browser. On iPhone, copy the link and paste it.</p>
          </div>
          <ShareDemo />
        </section>

        {/* The secret claim. */}
        <section className="bg-blush-deep">
          <div className={`${VIEW} mx-auto w-full max-w-[1180px] gap-8 px-5 py-10 shell:grid shell:grid-cols-[1fr_1fr] shell:gap-16 shell:px-10 shell:py-28`}>
            <div className="max-w-[480px]">
              <h2 className="text-display leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">Buy the gift. They’ll never know.</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-plum-soft">
                Pick something from Maya’s list and tap Reserve or Bought. It’s wrapped on your screen, and everyone else in the Circle sees it’s taken, so nobody buys it twice. Maya’s screen doesn’t change: no ribbon, no count, no hint.
              </p>
              <p className="mt-4 text-[17px] leading-relaxed text-plum-soft">
                It isn’t just hidden from her. GiftHub never sends your claim to Maya’s phone at all. She finds out it was you when she opens the gift and marks it received.
              </p>
            </div>
            <TwoScreens />
          </div>
        </section>

        {/* Circles. */}
        <section className={`${VIEW} mx-auto w-full max-w-[1180px] gap-10 px-5 py-10 shell:grid shell:grid-cols-[1fr_1fr] shell:items-center shell:gap-16 shell:px-10 shell:py-28`}>
          <div className="order-2 flex justify-center shell:order-1" aria-hidden="true">
            <div className="flex w-full max-w-[360px] -rotate-2 flex-col items-center gap-5 rounded-print bg-print px-6 pt-7 pb-8 text-center shadow-[0_2px_6px_rgba(59,29,63,.12),0_14px_30px_-18px_rgba(59,29,63,.35)]">
              <div className="flex -space-x-3">
                {['Maya', 'Sam', 'Priya', 'Leo'].map((n) => (
                  <span key={n} className="flex rounded-full ring-4 ring-print">
                    <Avatar name={n} size={56} />
                  </span>
                ))}
              </div>
              <div>
                <p className="text-[19px] leading-tight font-extrabold tracking-[-0.02em]">Maya invited you to Family</p>
                <p className="mt-1 text-small text-plum-soft">Enter the code, or just tap the link</p>
              </div>
              <div className="flex gap-1.5">
                {CODE.split('').map((c, i) => (
                  <span key={i} className="grid h-[52px] w-10 place-items-center rounded-print bg-blush text-[22px] font-extrabold shadow-[inset_0_0_0_1.5px_var(--color-edge)]">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="order-1 max-w-[480px] shell:order-2">
            <h2 className="text-display leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">A Circle for two, or for the whole family.</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-plum-soft">
              Start a Circle with your partner, or with friends and family, and send the invite link in any chat. You choose which wishes each Circle sees, and nobody in one Circle can see your others.
            </p>
            <p className="mt-4 text-[17px] leading-relaxed text-plum-soft">Any store, any currency. Mark how much you want each wish, so people know where to start.</p>
          </div>
        </section>

        {VIDEO_SRC && (
          <section className={`${VIEW} mx-auto w-full max-w-[960px] px-5 shell:px-10 shell:pb-20`}>
            <video src={VIDEO_SRC} controls playsInline preload="metadata" className="aspect-video w-full rounded-panel bg-plum" />
          </section>
        )}

        {/* Close, with the footer at the bottom of the same view. */}
        <div className={`${VIEW} justify-between shell:block`}>
          <section className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col items-center justify-center px-5 py-10 text-center shell:px-10 shell:pt-8 shell:pb-28">
            <GiftMark size={56} />
            <h2 className="mt-5 text-display leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">Start your list in a minute.</h2>
            <p className="mt-3 text-[17px] text-plum-soft">Free, with a Google account or your email.</p>
            <SignUp className="mt-7" />
          </section>
          <footer className="border-t border-edge">
            <nav className="mx-auto flex w-full max-w-[1180px] flex-wrap gap-x-6 gap-y-2 px-5 py-6 text-small text-plum-soft shell:px-10" aria-label="About GiftHub">
              <Link to="/help" className="hover:text-plum hover:underline">Help</Link>
              <Link to="/privacy" className="hover:text-plum hover:underline">Privacy</Link>
              <Link to="/terms" className="hover:text-plum hover:underline">Terms</Link>
              <Link to="/cookies" className="hover:text-plum hover:underline">Cookies</Link>
            </nav>
          </footer>
        </div>
      </main>
    </div>
  )
}
