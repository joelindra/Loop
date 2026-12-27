import { grades, sites, type Offer } from './data'
export function directory(raw: string) {
  const url = new URL(raw.trim())
  if (
    (url.protocol !== 'https:' &&
      !(
        url.protocol === 'http:' &&
        ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
      )) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error('Use an HTTPS site or a local agent address.')
  url.pathname = url.pathname
    .replace(/agent-manifest\.json$/, '')
    .replace(/\/?$/, '/')
  return url.href
}
export async function discover(raw: string): Promise<Offer[]> {
  const url = directory(raw)
  async function read(path: string) {
    const target = new URL(path, url)
    if (!target.href.startsWith(url))
      throw Error('Manifest points outside this site.')
    const r = await fetch(target, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
      referrerPolicy: 'no-referrer',
    })
    if (!r.ok || !r.headers.get('content-type')?.includes('json'))
      throw Error('Cannot read ' + target.pathname)
    const body = await r.text()
    if (body.length > 256000) throw Error('Agent document too large')
    return JSON.parse(body)
  }
  const m = await read('agent-manifest.json'),
    x = m.exchange,
    n = m.networks?.[0]
  if (
    !n?.hocon ||
    !m.peer_policy ||
    x?.version !== 1 ||
    x.requireApproval !== true ||
    x.access !== 'public-read' ||
    !m.actions?.agentTools?.includes('read_exchange')
  )
    throw Error(
      'This site needs a public LOOP v1 exchange with owner approval.',
    )
  const [network, links] = await Promise.all([
    read(n.hocon),
    read('links.json'),
  ])

  const { AgentNetwork, validateNetwork } = (window as any).loopRuntime
  const net = new AgentNetwork(network, n.name)
  if (
    !links.networks?.[n.name] ||
    net.findFrontMan() !== n.front_man ||
    !net.getAgentSpec(n.front_man)?.tools?.includes('website_read_exchange') ||
    validateNetwork(net).errors.length
  )
    throw Error('Invalid agent network.')
  const data = await read(x.offers)
  if (!Array.isArray(data) || data.length > 12)
    throw Error('Expected 0–12 public offers.')
  function clean(s: unknown, max = 45) {
    if (typeof s !== 'string' || !s.trim() || s.length > max)
      throw Error('Invalid listing field.')
    return s.trim()
  }
  const ids = new Set<string>()
  return data.map((o) => {
    const key = clean(o.id),
      item = clean(o.item),
      wants = clean(o.wants)
    if (
      ids.has(key) ||
      item === wants ||
      !grades.includes(o.condition) ||
      !grades.includes(o.minCondition || 'Good') ||
      [o.ram, o.minRam].some(
        (v) => v != null && (!Number.isInteger(v) || v < 0),
      )
    )
      throw Error('Invalid listing constraints.')
    ids.add(key)
    return {
      url,
      site: clean(m.brand),
      id: url + '#' + key,
      remoteId: key,
      owner: clean(o.owner, 22),

      location: clean(o.location),
      item,
      wants,
      condition: o.condition,
      minCondition: o.minCondition || 'Good',
      ram: o.ram,
      minRam: o.minRam,
      alternative: o.alternative && clean(o.alternative),
    }
  })
}

export type Decision = {
  status: 'approved' | 'declined' | 'pending'
  expires: number
}
export async function proposal(
  op: 'request' | 'cancel' | 'status',
  o: Offer,
  token: string,
  from?: Offer,
): Promise<Decision> {
  if (!o.url || !sites.some((s) => s.url === o.url))
    throw Error('External listings are read-only.')
  const incoming = from
    ? {
        item: from.item,
        location: from.location,
        ram: from.ram,
        condition: from.condition,
      }
    : undefined
  const r = await fetch(new URL('inventory/' + op, o.url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: o.remoteId, token, incoming }),
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    keepalive: op === 'cancel',
  })
  const result = await r.json()
  if (!r.ok)
    throw Error(o.site + ' · ' + (result.error || 'Proposal unavailable'))
  return result
}
