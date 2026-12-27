import { useEffect, useRef, useState } from 'react'
import { sites, grades, type Offer } from './data'
export type Scan = {
  url: string
  name: string
  offers: Offer[]
  failed?: boolean
}
type EventDetail = {
  phase: string
  kind: string
  status: string
  agent?: string
  tool?: string
}
export function useAgents(
  snap: {
    scans: Scan[]
    mine?: Offer
    route: Offer[]
    previous: string[]
    approved: Set<string>
  },
  record: (s: string, k?: number) => void,
) {
  const [ready, setReady] = useState(false),
    [active, activate] = useState(''),
    [draft, suggest] = useState<Offer>()
  const state = useRef(snap)
  state.current = snap
  // Scope the snapshot to this tab's coordinator and discovery specialist.
  // Only numeric counters enter instructions. Listing strings stay in tool results.
  const original = useRef(new Map<string, string>())
  useEffect(() => {
    if (!ready) return
    const network = (window as any).__nsweb.engine.top.network
    const { scans } = state.current
    const totals = {
      checkedSites: scans.filter((s) => !s.failed).length,
      failedSites: scans.filter((s) => s.failed).length,
      publicOffers: scans
        .filter((s) => !s.failed)
        .reduce((sum, s) => sum + s.offers.length, 0),
      directorySitesNotChecked: sites.filter(
        (site) => !scans.some((s) => s.url === site.url),
      ).length,
    }
    for (const name of ['loop_exchange_guide', 'discovery']) {
      const spec = network.getAgentSpec(name)
      if (!original.current.has(name))
        original.current.set(name, spec.instructions)
      spec.instructions =
        original.current.get(name) +
        '\n\nCurrent browser scan (authoritative for coverage, supersedes older chat and single-partner replies): ' +
        JSON.stringify(totals) +
        '. For network coverage questions report checkedSites, failedSites and publicOffers as digits. Use discovery for coverage audits. Do not infer site-specific inventory from totals.'
    }
  }, [ready, snap.scans])
  useEffect(() => {
    const w = window as any
    w.loopState = () => {
      const { scans, mine, route, previous, approved } = state.current
      const publicTerms = ({
        site,
        item,
        wants,
        condition,
        location,
        ram,
        minRam,
        minCondition,
        alternative,
      }: Offer) => ({
        site,
        item,
        wants,
        condition,
        location,
        ram,
        minRam,
        minCondition,
        alternative,
      })
      return {
        configuredSites: sites.length,
        checkedSites: scans.filter((s) => !s.failed).length,
        failedSites: scans.filter((s) => s.failed).length,
        publicOffers: scans.reduce((sum, s) => sum + s.offers.length, 0),
        coverage: scans.map((s) => ({
          site: s.name,
          publicOffers: s.failed ? null : s.offers.length,
          checked: !s.failed,
        })),
        myTerms: mine ? publicTerms(mine) : null,
        offers: scans.flatMap((s) => s.offers.map(publicTerms)),
        route: route.map(publicTerms),
        previous,
        approvals: approved.size,
        publication: 'Private preference. No automatic trade.',
      }
    }
    w.loopDraft = (input: Offer) => {
      const { item, wants, condition, minRam, location } = input
      if (
        ![item, wants, location].every((v) => v?.trim() && v.length <= 45) ||
        item.toLowerCase() === wants.toLowerCase() ||
        !grades.includes(condition)
      )
        return {
          ok: false,
          reason: 'Provide distinct items, condition and city.',
        }
      suggest({
        id: 'me',
        owner: 'You',
        site: 'LOOP',
        item,
        wants,
        location,
        condition,
        minRam,
        minCondition: 'Good',
      })
      return { ok: true, status: 'Draft only. The user must review it.' }
    }
    const current = new Map<string, string>()
    const onEvent = (event: CustomEvent<EventDetail & { id: string }>) => {
      const e = event.detail
      if (e.kind === 'agent' && e.agent) {
        const label =
          e.agent === 'loop_exchange_guide'
            ? 'orchestrator'
            : e.agent.replace('_exchange_guide', '')
        if (e.phase === 'start') {
          current.set(e.id, label)
          record(label + ' · Started', 1)
        }
        if (e.phase === 'end') {
          current.delete(e.id)
          record(
            label + (e.status === 'ok' ? ' · Completed' : ' · Stopped'),
            e.status === 'ok' ? 0 : 2,
          )
        }
        activate([...current.values()].at(-1) ?? '')
      } else if (e.phase === 'end' && e.kind === 'tool')
        record((e.tool || 'Tool') + ' · ' + e.status, 1)
    }
    w.loopRuntime
      .boot('#assistant')
      .then(({ trace }: any) => {
        trace.addEventListener('event', onEvent)
        setReady(true)
        record('LOOP runtime loaded · 7 core skills')
      })
      .catch(() => {
        record('Could not load the agent runtime', 2)
        document.querySelector('#assistant')!.textContent =
          'Agent runtime unavailable. Refresh this page.'
      })
  }, [])
  return { ready, active, draft, suggest }
}
