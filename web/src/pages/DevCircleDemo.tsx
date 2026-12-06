import { useState } from 'react'
import { ItemsView } from '../components/ItemViews'
import { Page } from '../components/Page'
import { SlidingPill } from '../components/SlidingPill'
import { Avatar, Button } from '../components/ui'
import type { Claim, ClaimStatus } from '../lib/claims'
import type { Item } from '../lib/wishlist'
import { ClaimSlot } from './Circle'

/**
 * Dev only (/dev/circle): a four-person Circle with made-up wishes and claims, drawn with the
 * real list components, so every member's view can be checked without four accounts.
 * Nothing is saved; reload to start over.
 */

const PEOPLE = [
  { id: 'ana', name: 'Ana Ruiz' },
  { id: 'ben', name: 'Ben Okafor' },
  { id: 'cara', name: 'Cara Lin' },
  { id: 'dev', name: 'Dev Patel' },
]
const first = (id: string) => PEOPLE.find((p) => p.id === id)!.name.split(' ')[0]

let n = 0
const wish = (owner: string, title: string, priority: number, price: number, currency = 'GBP'): Item => ({
  id: `demo-${++n}`,
  owner_id: owner,
  title,
  url: null,
  image_url: null,
  domain: 'shop.example',
  price,
  currency,
  original_price: null,
  priority,
  notes: null,
  created_at: new Date(Date.now() - n * 86_400_000).toISOString(),
  occasions: [],
  circle_ids: ['demo'],
})

const ITEMS: Item[] = [
  wish('ana', 'Leather watch', 9, 180),
  wish('ana', 'Pottery class for two', 7, 95),
  wish('ana', 'Linen bedding set', 5, 140),
  wish('ben', 'Wireless headphones', 10, 249),
  wish('ben', 'Climbing chalk bag', 4, 22),
  wish('ben', 'Cast iron skillet', 6, 45),
  wish('cara', 'Film camera', 8, 129),
  wish('cara', 'Wool scarf', 6, 45),
  wish('dev', 'Board game: Cascadia', 7, 38),
  wish('dev', 'Espresso grinder', 9, 160),
  wish('dev', 'Running vest', 5, 60),
]

type DemoClaim = { status: ClaimStatus; by: string }
const START: Record<string, DemoClaim> = {
  'demo-1': { status: 'reserved', by: 'ben' }, // Ben plans Ana's watch
  'demo-2': { status: 'bought', by: 'cara' }, // Cara bought Ana's pottery class
  'demo-4': { status: 'reserved', by: 'dev' }, // Dev plans Ben's headphones
  'demo-7': { status: 'reserved', by: 'ana' }, // Ana plans Cara's camera
  'demo-10': { status: 'bought', by: 'ben' }, // Ben bought Dev's grinder
}

export function DevCircleDemo() {
  const [viewer, setViewer] = useState('ana')
  const [who, setWho] = useState('ana')
  const [claims, setClaims] = useState(START)

  const items = ITEMS.filter((i) => i.owner_id === who)
  const isMe = who === viewer
  const tabs = [PEOPLE.find((p) => p.id === viewer)!, ...PEOPLE.filter((p) => p.id !== viewer)]
  // What this viewer's database call would return: claims on everyone's wishes but their own.
  const seen: Record<string, Claim> = {}
  for (const [id, c] of Object.entries(claims)) {
    if (ITEMS.find((i) => i.id === id)?.owner_id === viewer) continue
    seen[id] = { status: c.status, mine: c.by === viewer, giverName: PEOPLE.find((p) => p.id === c.by)!.name }
  }

  function claim(id: string, status: ClaimStatus | null) {
    setClaims((all) => {
      const next = { ...all }
      if (status) next[id] = { status, by: viewer }
      else delete next[id]
      return next
    })
  }

  return (
    <div className="mx-auto max-w-[960px] px-4 py-6">
      <div className="mb-6 rounded-panel bg-print p-4">
        <p className="text-small font-semibold text-plum-soft">Mock-up. Viewing as:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PEOPLE.map((p) => (
            <Button
              key={p.id}
              variant={p.id === viewer ? 'primary' : 'ghost'}
              className="h-[38px]! gap-2 pl-1.5! text-small"
              onClick={() => {
                setViewer(p.id)
                setWho(p.id)
              }}
            >
              <Avatar name={p.name} size={28} />
              {first(p.id)}
            </Button>
          ))}
        </div>
      </div>

      <Page title="Weekend crew" lead={`With ${PEOPLE.filter((p) => p.id !== viewer).map((p) => p.name).join(', ')}.`}>
        <section aria-label="Lists" className="mt-6">
          <div role="tablist" aria-label="Whose list" className="relative -mx-4 -my-[5px] flex gap-1.5 overflow-x-auto px-4 py-[5px] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            <SlidingPill active='[aria-selected="true"]' watch={who} />
            {tabs.map((m) => (
              <button
                key={m.id}
                role="tab"
                type="button"
                aria-selected={m.id === who}
                onClick={() => setWho(m.id)}
                className="tap relative h-[38px] shrink-0 rounded-full px-4 font-semibold text-plum-soft transition-colors duration-200 hover:bg-blush-deep aria-selected:text-white aria-selected:hover:bg-transparent"
              >
                {m.id === viewer ? 'Your list' : first(m.id)}
                <span className="ml-1.5 opacity-75">{ITEMS.filter((i) => i.owner_id === m.id).length}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" className="mt-5">
            <ItemsView
              key={`${viewer}-${who}`}
              items={items}
              view="strip"
              claims={isMe ? undefined : seen}
              slot={(item) =>
                isMe ? (
                  <Button variant="ghost" className="h-[34px]! px-3.5! text-small">
                    Edit
                  </Button>
                ) : (
                  <ClaimSlot claim={seen[item.id] ?? null} loading={false} onClaim={(s) => claim(item.id, s)} onDate={() => {}} />
                )
              }
            />
          </div>
        </section>
      </Page>
    </div>
  )
}
