import { useState, useRef, useEffect } from 'react'
import { proposal } from './discovery'
import type { Offer } from './data'
type Pending = { members: Offer[]; tokens: string[]; timer?: number }
export function useApprovals(
  route: Offer[],
  record: (s: string, k?: number) => void,
  recover: (o: Offer) => void,
) {
  const [approved, vote] = useState(new Set<string>()),
    [error, warn] = useState(''),
    [waiting, wait] = useState(false)
  const pending = useRef<Pending | null>(null)
  function clear() {
    const p = pending.current
    pending.current = null
    if (p) {
      window.clearTimeout(p.timer)
      p.members.forEach((o, i) => {
        void proposal('cancel', o, p.tokens[i]).catch(() => {})
      })
    }
    vote(new Set())
    warn('')
    wait(false)
  }
  useEffect(() => {
    const close = () => clear()
    window.addEventListener('pagehide', close)
    return () => window.removeEventListener('pagehide', close)
  }, [])
  async function send() {
    if (!route.length || pending.current) return
    const members = route.slice(1)
    const p: Pending = {
      members,
      tokens: members.map(() => crypto.randomUUID()),
    }
    pending.current = p
    wait(true)
    warn('')
    async function tick(initial: boolean) {
      const results = await Promise.allSettled(
        members.map((o, i) =>
          proposal(
            initial ? 'request' : 'status',
            o,
            p.tokens[i],
            route[(i + 2) % route.length],
          ),
        ),
      )
      if (pending.current !== p) {
        if (initial)
          members.forEach((o, i) => {
            void proposal('cancel', o, p.tokens[i]).catch(() => {})
          })
        return
      }
      const invalid = results.findIndex(
        (result) =>
          result.status === 'rejected' || result.value.status === 'declined',
      )
      if (invalid >= 0) {
        const result = results[invalid]
        const message =
          result.status === 'rejected'
            ? String(result.reason)
            : members[invalid].site + ' declined the proposal'
        clear()
        warn(message)
        record(message, 2)
        if (result.status === 'fulfilled' || /Offer unavailable/.test(message))
          recover(members[invalid])
        return
      }
      const next = new Set(['me'])
      results.forEach((r, i) => {
        if (r.status === 'fulfilled' && r.value.status === 'approved')
          next.add(members[i].id)
      })
      vote(next)
      wait(false)
      if (initial)
        record('Approval requests sent to ' + members.length + ' owners')
      p.timer = window.setTimeout(() => tick(false), 3500)
    }
    await tick(true)
  }
  return { approved, error, waiting, send, clear }
}
