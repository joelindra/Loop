import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Compass,
  ArrowLeftRight,
  Bot,
  ChevronDown,
  ArrowRight,
  Plus,
  ArrowDownUp,
  SquarePen,
  Globe,
  ScanSearch,
  MapPin,
  FlaskConical,
  Activity,
  Check,
  ChevronRight,
  X,
  ShieldCheck,
  Package,
  ExternalLink,
  LoaderCircle,
  Network as NetworkIcon,
  Link,
  Radio,
  UserRound,
  ArrowUpRight,
  CheckCheck,
} from 'lucide-react'
import '@fontsource-variable/geist'
import { Network, Butterfly } from './Network'
import {
  core,
  sites,
  items,
  grades,
  asset,
  need,
  detail,
  type Offer,
} from './data'
import { discover, directory } from './discovery'
import { solve, unmet, accepts, direct } from './engine'
import { useAgents, type Scan } from './agents'
import { useApprovals } from './approvals'
import './style.css'
import './responsive.css'
import './live.css'

type Log = { time: string; text: string; kind: number }
function entry(text: string, kind = 0): Log {
  return { text, time: new Date().toLocaleTimeString('en-GB'), kind }
}
function Pic({ item }: { item: string }) {
  return asset(item) >= 0 ? (
    <img
      className="product"
      src={'/assets/item' + asset(item) + '.webp'}
      alt=""
    />
  ) : (
    <Package size={46} />
  )
}
function Dialog({
  children,
  title,
  close,
  wide = false,
}: {
  children: ReactNode
  title: string
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet">
        <div className="paneltop">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function App() {
  const [mine, setMine] = useState<Offer | undefined>(
    () => JSON.parse(localStorage.getItem('loop:terms') || 'null') || undefined,
  )
  const [scans, update] = useState<Scan[]>([]),
    [extra, add] = useState<string[]>([])
  const [route, propose] = useState<Offer[]>([]),
    [previous, remember] = useState<string[]>([])
  const [modal, show] = useState(''),
    [menu, drop] = useState(false),
    [chat, openChat] = useState(false)
  const [busy, run] = useState(false),
    [error, warn] = useState(''),
    [message, say] = useState('')
  const [edit, change] = useState<Partial<Offer>>({}),
    [url, setUrl] = useState(''),
    [selected, pick] = useState<Offer>(),
    [role, inspect] = useState(core[0]),
    [remove, exclude] = useState('')
  const [logs, setLogs] = useState<Log[]>([])
  const record = (text: string, kind = 0) =>
    setLogs((old) => [entry(text, kind), ...old].slice(0, 100))
  const listings = scans.flatMap((s) => s.offers)
  const data = mine ? [mine, ...listings] : listings
  const found = !!route.length
  const checked = scans.filter((s) => !s.failed).length
  const open = (name: string) => {
    show(name)
    drop(false)
    warn('')
    exclude('')
  }
  const close = () => open('')
  function recover(o: Offer) {
    const next = scans.map((s) => ({
      ...s,
      offers: s.offers.filter((x) => x.id !== o.id),
    }))
    update(next)
    remember(route.map((x) => x.site))
    const cycle = mine ? solve([mine, ...next.flatMap((s) => s.offers)]) : []
    propose(cycle)
    record(
      'Route recalculated · ' +
        cycle.length +
        ' matches. New approvals required.',
      2,
    )
  }
  const decisions = useApprovals(route, record, recover)
  const { approved } = decisions
  const agents = useAgents({ scans, mine, route, previous, approved }, record)
  const locked = approved.size > 0 || decisions.waiting
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        openChat(false)
        drop(false)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function save(o?: Offer) {
    if (locked) return
    if (o) {
      if (
        !o.item?.trim() ||
        !o.wants?.trim() ||
        !o.location?.trim() ||
        !grades.includes(o.condition) ||
        o.item.trim().toLowerCase() === o.wants.trim().toLowerCase()
      )
        return warn('Enter two different items, the condition and your city.')
      o = {
        ...o,
        id: 'me',
        site: 'LOOP',
        owner: 'You',
        item: o.item.trim(),
        wants: o.wants.trim(),
        location: o.location.trim(),
        minCondition: o.minCondition || 'Good',
        ram: o.item.trim().toLowerCase() === 'laptop' ? o.ram : undefined,
        minRam:
          o.wants.trim().toLowerCase() === 'laptop' ? o.minRam : undefined,
      }
      localStorage.setItem('loop:terms', JSON.stringify(o))
    } else localStorage.removeItem('loop:terms')
    setMine(o)
    say('')
    propose([])
    remember([])
    decisions.clear()
    close()
    record(o ? 'Exchange terms saved on this device' : 'Local terms removed')
  }
  function editOffer() {
    change(mine || {})
    open('edit')
  }
  async function search() {
    if (locked || busy) return
    close()
    run(true)
    say('Reading public inventories…')
    const targets = [...sites.map((s) => s.url), ...extra]
    try {
      const next = await Promise.all(
        targets.map(async (url) => {
          const name =
            sites.find((s) => s.url === url)?.label || new URL(url).host
          try {
            const offers = await discover(url)
            record(name + ' · ' + offers.length + ' available', 1)
            return { url, name, offers }
          } catch {
            record(name + ' · Unavailable', 2)
            return { url, name, offers: [], failed: true }
          }
        }),
      )
      update(next)
      const all = next.flatMap((s) => s.offers)
      const cycle = mine ? solve([mine, ...all]) : []
      if (route.length) remember(route.map((o) => o.site))
      decisions.clear()
      propose(cycle)
      const summary = cycle.length
        ? cycle.length + ' needs matched'
        : next.every((s) => s.failed)
          ? 'No sites responded'
          : !all.length
            ? 'No available offers on checked sites'
            : !mine
              ? all.length + ' offers found · Add your terms'
              : 'No compatible cycle found'
      say(summary)
      record(summary)
      if (!cycle.length) open('results')
    } finally {
      run(false)
    }
  }
  async function connect() {
    run(true)
    warn('')
    try {
      const root = directory(url)
      if (
        root === location.origin + '/' ||
        sites.some((s) => s.url === root) ||
        extra.includes(root)
      )
        throw Error('Already in the directory.')
      if (extra.length >= 4)
        throw Error('Four additional websites are supported.')
      const offers = await discover(root)
      say('')
      propose([])
      remember([])
      decisions.clear()
      update([
        ...scans,
        { name: offers[0]?.site || new URL(root).host, url: root, offers },
      ])
      add([...extra, root])
      setUrl('')
      record('Website connected · ' + offers.length + ' offers', 1)
      close()
    } catch (e) {
      warn(String(e))
    } finally {
      run(false)
    }
  }
  function details(o: Offer) {
    pick(o)
    open('node')
  }
  const simulated = data.filter((o) => o.id !== remove)
  const cycle = modal === 'what' && mine ? solve(simulated) : []
  const allowed = route
    .slice(1)
    .every((o) => sites.some((s) => s.url === o.url))
  const ask = (text = '') => {
    close()
    openChat(true)
    requestAnimationFrame(() => {
      const input = document.querySelector<HTMLInputElement>('#ns-input')
      if (input) {
        if (text) input.value = text
        input.focus()
      }
    })
  }
  const activity = (all = false) => (
    <div className="logs">
      {logs.slice(0, all ? 100 : 3).map((l, i) => {
        const Icon = [Check, Globe, Radio][l.kind]
        return (
          <div key={i}>
            <span className={'type' + l.kind}>
              <Icon />
            </span>
            {l.text}
            <time>{l.time}</time>
          </div>
        )
      })}
    </div>
  )
  const inventory = (
    <>
      <p>
        {checked} sites checked · {listings.length} public offers ·{' '}
        {scans.length - checked} unavailable
      </p>
      {scans.map((s) => (
        <div key={s.url} className="review">
          <a href={s.url} target="_blank" rel="noreferrer">
            {s.name} ↗
          </a>
          <span>{s.failed ? 'Unavailable' : s.offers.length + ' offers'}</span>
        </div>
      ))}
      {listings.map((o) => (
        <button key={o.id} className="choice" onClick={() => details(o)}>
          {o.site} · {o.item} → {o.wants}
          <ChevronRight />
        </button>
      ))}
    </>
  )
  const siteLinks = (
    <div className="tags">
      {[...sites.map((s) => s.url), ...extra].map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {sites.find((s) => s.url === url)?.label || new URL(url).host}
          <ExternalLink />
        </a>
      ))}
    </div>
  )
  const label = agents.active ? 'Working' : agents.ready ? 'Ready' : 'Loading'
  return (
    <>
      <header className="top">
        <div className="container bar">
          <button
            className="brand"
            onClick={() => {
              close()
              openChat(false)
              window.scrollTo(0, 0)
            }}
          >
            <img src="/logo.svg" alt="" />
            LOOP
          </button>
          <nav>
            <button
              className={!chat ? 'active' : ''}
              onClick={() => {
                openChat(false)
                close()
              }}
            >
              <Compass />
              Discover
            </button>
            <button onClick={() => open('review')}>
              <ArrowLeftRight />
              Exchanges{found && <i />}
            </button>
            <button
              aria-controls="assistant"
              className={chat ? 'active' : ''}
              onClick={() => ask()}
            >
              <Bot />
              My Agent
            </button>
          </nav>
          <div className="right">
            <span className="online">
              <i />
              {label}
            </span>
            <button
              className="profile"
              aria-label="Profile and settings"
              aria-expanded={menu}
              onClick={() => drop(!menu)}
            >
              <UserRound />
              <ChevronDown />
            </button>
            {menu && (
              <>
                <button
                  className="backdrop"
                  aria-label="Close menu"
                  onClick={() => drop(false)}
                />
                <div className="menu">
                  <h3>Local workspace</h3>
                  <button disabled={locked || busy} onClick={editOffer}>
                    <SquarePen />
                    Edit exchange
                  </button>
                  <button onClick={() => open('sites')}>
                    <Globe />
                    Agent websites
                  </button>
                  <button onClick={() => open('results')}>
                    <Package />
                    Public inventory
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container">
        <div className="intro">
          <div>
            <h1>
              The right connection <em>changes everything.</em>
            </h1>
            <p>Discover multi-way exchanges across independent websites.</p>
          </div>
          <button className="outline what" onClick={() => open('what')}>
            <FlaskConical />
            What if?
          </button>
        </div>
        <div className="grid">
          <section className="panel exchange">
            <div className="paneltop">
              <h2>
                <ArrowLeftRight className="mint" />
                {found ? 'Loop found' : 'Your exchange'}
              </h2>
              <button
                className="text"
                disabled={locked || busy}
                onClick={editOffer}
              >
                <SquarePen />
                {mine ? 'Edit' : 'Set up'}
              </button>
            </div>
            <div className="trade">
              {(['item', 'wants'] as const).map((key, i) => (
                <button
                  key={key}
                  className={'item ' + (i ? 'want' : 'offer')}
                  disabled={busy || locked}
                  onClick={editOffer}
                >
                  <div>
                    <small>{i ? "You're looking for" : 'You offer'}</small>
                    <h3>
                      {mine
                        ? mine[key]
                        : i
                          ? 'What do you need?'
                          : 'Add an item'}
                    </h3>
                    <p>
                      {mine
                        ? i
                          ? need(mine)
                          : detail(mine)
                        : i
                          ? 'Set requirements'
                          : 'Describe its condition'}
                    </p>
                  </div>
                  {mine ? (
                    <Pic item={mine[key]} />
                  ) : (
                    <span className="emptyIcon">
                      {i ? <ScanSearch /> : <Package />}
                    </span>
                  )}
                </button>
              ))}
              <span className="swap">
                <ArrowDownUp />
              </span>
            </div>
            <div className="place">
              {found ? (
                <>
                  <CheckCheck />
                  {approved.size} of {route.length} approved
                </>
              ) : mine ? (
                <>
                  <MapPin />
                  {mine.location}
                </>
              ) : (
                <>
                  <ShieldCheck />
                  Local preferences
                </>
              )}
            </div>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                found ? open('review') : mine ? open('consent') : editOffer()
              }
            >
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  Checking…
                </>
              ) : found ? (
                <>
                  Review exchange
                  <ArrowRight />
                </>
              ) : mine ? (
                <>
                  <ScanSearch />
                  Find a Loop
                </>
              ) : (
                <>
                  <Plus />
                  Create exchange
                </>
              )}
            </button>
          </section>
          <Network
            data={data}
            route={route}
            approved={approved}
            ready={agents.ready}
            active={agents.active}
            checked={checked}
            busy={busy || !!agents.active}
            pick={details}
            inspect={(id) => {
              inspect(core.find((a) => a.id === id)!)
              open('skill')
            }}
            connect={() => open('sites')}
            message={busy ? message : ''}
          />
        </div>
        <div className="lower">
          <section className="panel activity">
            <div className="paneltop">
              <h2>
                <Activity className="mint" />
                Agent activity
              </h2>
              <button className="text" onClick={() => open('logs')}>
                View all
                <ChevronRight />
              </button>
            </div>
            {activity()}
            {logs.length < 2 && (
              <p className="quiet">
                Search the network or ask your agent to get started.
              </p>
            )}
          </section>
          <section className="panel feature">
            <Butterfly />
            <small>Community network</small>
            <h2>
              {checked
                ? checked + ' sites checked'
                : sites.length + extra.length + ' partner websites'}
            </h2>
            <p>
              {checked
                ? listings.length + ' available offers at last check.'
                : 'Check live inventories before setting your terms.'}
            </p>
            <button
              className="text"
              disabled={busy}
              onClick={() => open(checked ? 'results' : 'consent')}
            >
              {checked ? 'View inventory' : 'Search network'}
              <ArrowRight />
            </button>
          </section>
        </div>
        <footer>
          <button onClick={() => open('sites')}>
            <NetworkIcon />
            Agent directory
            <ChevronDown />
          </button>
          <button onClick={() => open('results')}>
            <Package />
            Inventory
          </button>
          <a href="/agent-manifest.json" target="_blank">
            Agent manifest
            <ArrowUpRight />
          </a>
        </footer>
      </main>
      <div className={'agentwrap ' + (chat ? 'visible' : '')} inert={!chat}>
        <button
          className="backdrop"
          aria-label="Close agent"
          onClick={() => openChat(false)}
        />
        <section className="panel agent">
          <div className="paneltop">
            <h2>
              <Bot />
              My Agent · LOOP
            </h2>
            <button
              className="icon"
              aria-label="Close"
              onClick={() => openChat(false)}
            >
              <X />
            </button>
          </div>
          <p>
            Questions and relevant exchange terms go to the LOOP model. Leave
            out contact details. Partner access requires your consent.
          </p>
          {agents.draft && (
            <button
              className="outline suggestion"
              disabled={locked || busy}
              onClick={() => {
                change(agents.draft!)
                agents.suggest(undefined)
                openChat(false)
                open('edit')
              }}
            >
              Review draft · {agents.draft.item} → {agents.draft.wants}
            </button>
          )}
          {scans.length > 0 && (
            <div className="coverage" data-testid="coverage">
              Last scan · {checked} sites checked · {scans.length - checked}{' '}
              failed · {listings.length} public offers
            </div>
          )}
          <div id="assistant" />
        </section>
      </div>
      {modal === 'edit' && (
        <Dialog title="Your exchange" close={close}>
          <p>
            Choose a catalog item or enter your own. Your preferences stay in
            this browser until you request a review or ask the model.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              save(edit as Offer)
            }}
          >
            <datalist id="catalog">
              {items.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </datalist>
            {(['item', 'wants'] as const).map((k, i) => (
              <div className="fields" key={k}>
                <label>
                  {i ? 'Looking for' : 'You offer'}
                  <input
                    list="catalog"
                    maxLength={45}
                    required
                    value={edit[k] || ''}
                    onChange={(e) => change({ ...edit, [k]: e.target.value })}
                  />
                </label>
                <label>
                  {i ? 'Minimum condition' : 'Condition'}
                  <select
                    required
                    value={
                      i ? edit.minCondition || 'Good' : edit.condition || ''
                    }
                    onChange={(e) =>
                      change({
                        ...edit,
                        [i ? 'minCondition' : 'condition']: e.target.value,
                      })
                    }
                  >
                    <option value="">Choose</option>
                    {grades.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
            <label>
              City
              <input
                required
                maxLength={45}
                value={edit.location || ''}
                onChange={(e) => change({ ...edit, location: e.target.value })}
              />
            </label>
            {[edit.item, edit.wants].map(
              (v, i) =>
                v?.trim().toLowerCase() === 'laptop' && (
                  <label key={i}>
                    {i ? 'Minimum RAM (GB)' : 'Laptop RAM (GB)'}
                    <input
                      type="number"
                      min={1}
                      max={4096}
                      value={(i ? edit.minRam : edit.ram) ?? ''}
                      onChange={(e) =>
                        change({
                          ...edit,
                          [i ? 'minRam' : 'ram']: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                    />
                  </label>
                ),
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary">Save exchange</button>
          </form>
          {mine && (
            <button className="sub danger" onClick={() => save()}>
              Remove local terms
            </button>
          )}
        </Dialog>
      )}
      {modal === 'consent' && (
        <Dialog title="Search network" close={close}>
          <p>
            Read public manifests, skills and inventory from these websites now?
            This search runs in your browser without contacting the AI model.
          </p>
          {siteLinks}
          <button
            className="primary"
            disabled={locked || busy}
            onClick={search}
          >
            Allow and search
            <ArrowRight />
          </button>
          <button className="sub" onClick={close}>
            Cancel
          </button>
        </Dialog>
      )}
      {modal === 'results' && (
        <Dialog title="Network inventory" close={close}>
          {message && !busy && <h3>{message}</h3>}
          {inventory}
          <button
            className="primary"
            disabled={locked || busy}
            onClick={() => open('consent')}
          >
            {checked ? 'Refresh inventory' : 'Search network'}
          </button>
          <button className="sub" onClick={() => open('sites')}>
            Open community websites
          </button>
        </Dialog>
      )}
      {modal === 'sites' && (
        <Dialog title="Agent websites" close={close}>
          <p>
            Open a community to publish a real offer or manage its approval.
            Each community keeps its own inventory.
          </p>
          {siteLinks}
          <h3>Connect another site</h3>
          <p>
            Read a LOOP-compatible manifest, network and public inventory.
            External listings are read-only.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              connect()
            }}
          >
            <input
              aria-label="Website URL"
              type="url"
              placeholder="https://campus.example/exchange/"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            {error && <p role="alert">{error}</p>}
            <button disabled={locked || busy} className="primary">
              <Link />
              {busy ? 'Reading…' : 'Allow and discover'}
            </button>
          </form>
          <button
            className="sub"
            disabled={locked || busy}
            onClick={() => open('consent')}
          >
            Search all sites
          </button>
        </Dialog>
      )}
      {modal === 'logs' && (
        <Dialog title="Agent activity" close={close}>
          {activity(true)}
        </Dialog>
      )}
      {modal === 'skill' && (
        <Dialog title={role.label} close={close}>
          <small>Core agent · LOOP</small>
          <p>
            {agents.ready
              ? (window as any).__nsweb?.engine.top.network.getAgentSpec(
                  role.id === 'orchestrator' ? 'loop_exchange_guide' : role.id,
                )?.function?.description
              : 'Loading agent network…'}
          </p>
          <button
            className="primary"
            onClick={() => ask('Use ' + role.id + ' to ')}
          >
            Ask my agent
            <ArrowRight />
          </button>
        </Dialog>
      )}
      {modal === 'node' && selected && (
        <Dialog title={selected.owner} close={close}>
          <p>
            {selected.site} · {selected.location} ·{' '}
            {approved.has(selected.id)
              ? 'Approved'
              : route.includes(selected)
                ? 'Awaiting approval'
                : 'Available'}
          </p>
          <div className="summary">
            <Pic item={selected.item} />
            <div>
              <small>Offers</small>
              <h3>{selected.item}</h3>
              {detail(selected)}
            </div>
          </div>
          <div className="summary">
            <Pic item={selected.wants} />
            <div>
              <small>Needs</small>
              <h3>
                {selected.wants}
                {selected.alternative ? ' or ' + selected.alternative : ''}
              </h3>
              {need(selected)}
            </div>
          </div>
          <p>
            {data.find((o) => accepts(selected, o))?.site
              ? 'Compatible supply from ' +
                data.find((o) => accepts(selected, o))?.site
              : 'No compatible supplier in this snapshot.'}
          </p>
          <button
            className="primary"
            onClick={() => open(found ? 'review' : 'results')}
          >
            Back to {found ? 'exchange' : 'inventory'}
          </button>
        </Dialog>
      )}
      {modal === 'review' && (
        <Dialog
          title={found ? 'Review exchange' : 'Exchanges'}
          close={close}
          wide={found}
        >
          {previous.length > 0 && (
            <p>
              Previous route · {previous.join(' ← ')}. The old approvals are no
              longer valid.
            </p>
          )}
          {!found ? (
            <>
              <p>
                No active proposal.{' '}
                {mine
                  ? 'Search current listings to find a route.'
                  : 'Set your exchange terms to begin.'}
              </p>
              <button
                disabled={busy}
                className="primary"
                onClick={() => (mine ? open('consent') : editOffer())}
              >
                {mine ? 'Find a Loop' : 'Create exchange'}
              </button>
            </>
          ) : (
            <>
              <p className="big">
                {route.length} needs matched · {direct(data)} direct matches ·
                $0 cash
              </p>
              <p>
                {approved.size} of {route.length} approved.{' '}
                {approved.size === route.length
                  ? 'Temporary holds confirmed. No handover has taken place.'
                  : 'Review the condition and value. Each owner decides on their own website.'}
              </p>
              {route.map((o, i) => {
                const from = route[(i + 1) % route.length]
                return (
                  <div className="review" key={o.id}>
                    <div>
                      <strong>{o.owner}</strong> · {o.site}
                      <p>
                        Give {o.item} · Receive {from.item} from {from.owner}
                      </p>
                      <span>{detail(from)}</span>
                    </div>
                    <span>
                      {approved.has(o.id)
                        ? 'Approved'
                        : locked
                          ? 'Pending'
                          : 'Proposed'}
                    </span>
                  </div>
                )
              })}
              {allowed ? (
                <>
                  <p>
                    Approval sends the incoming item, condition, city and RAM to
                    each participating site for owner review. Requests expire
                    after 10 minutes.
                  </p>
                  {!locked && (
                    <button className="primary" onClick={decisions.send}>
                      Approve and request owner reviews
                    </button>
                  )}
                </>
              ) : (
                <p>
                  External sites require separate approval. No requests can be
                  sent for this route.
                </p>
              )}
              <button
                className="sub danger"
                disabled={decisions.waiting}
                onClick={() => {
                  decisions.clear()
                  propose([])
                  record('Proposal closed')
                  close()
                }}
              >
                {locked
                  ? 'Cancel requests and release holds'
                  : 'Decline exchange'}
              </button>
            </>
          )}
          {decisions.error && <p role="alert">{decisions.error}</p>}
        </Dialog>
      )}
      {modal === 'what' && (
        <Dialog title="What if?" close={close}>
          <p>
            Test removal against the last read of real offers. Published
            inventory stays unchanged.
          </p>
          {mine && listings.length ? (
            <>
              <label>
                Remove an offer
                <select
                  value={remove}
                  onChange={(e) => exclude(e.target.value)}
                >
                  <option value="">Keep all offers</option>
                  {listings.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.site} · {o.item}
                    </option>
                  ))}
                </select>
              </label>
              <div className="figures">
                <div>
                  {simulated.length}
                  <p>Offers</p>
                </div>
                <div>
                  {cycle.length}
                  <p>Needs matched</p>
                </div>
                <div>
                  {direct(simulated)}
                  <p>Direct matches</p>
                </div>
              </div>
              {unmet(simulated).length > 0 && (
                <>
                  <h3>Needs without a supplier</h3>
                  <p>
                    {unmet(simulated)
                      .slice(0, 5)
                      .map(([name, count]) => name + ' × ' + count)
                      .join(' · ')}
                  </p>
                </>
              )}
              <p>
                {cycle.length
                  ? [...cycle, mine].map((o) => o.owner).join(' ← ')
                  : 'No complete cycle in this selection.'}
              </p>
            </>
          ) : (
            <p>
              {mine
                ? 'No public offers to remove.'
                : 'Create your exchange first.'}
            </p>
          )}
          <button
            className="primary"
            disabled={locked || busy}
            onClick={() => (mine ? open('consent') : editOffer())}
          >
            {mine ? 'Refresh inventory' : 'Create exchange'}
          </button>
        </Dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
