import { randomUUID } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
} from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
const grades = ['Fair', 'Good', 'Excellent', 'Like new']
const clean = (value, max = 45) => {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    /[<>@\r\n]|https?:|\d{8}/i.test(value)
  )
    throw Error('Invalid public field')
  return value.trim()
}
const uuid = (value) =>
  typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value)
export function inventory(
  site,
  folder = join(homedir(), '.loop-exchange', 'communities'),
) {
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const file = join(folder, site + '.json')
  const records = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
  const save = () => {
    writeFileSync(file + '.new', JSON.stringify(records), { mode: 0o600 })
    renameSync(file + '.new', file)
  }
  return function execute(op, body = {}) {
    const { id, secret, token } = body
    const now = Date.now()
    for (const r of records) if (r.request?.expires <= now) delete r.request
    if (op === 'list')
      return records
        .filter((r) => r.request?.status !== 'approved')
        .map((r) => r.offer)
    if (op === 'publish') {
      if (records.length >= 12) throw Error('Site at capacity')
      const {
        item,
        wants,
        condition,
        location,
        owner,
        ram,
        minRam,
        minCondition = 'Good',
        alternative,
      } = body
      if (
        !uuid(secret) ||
        !grades.includes(condition) ||
        !grades.includes(minCondition) ||
        clean(item).toLowerCase() === clean(wants).toLowerCase() ||
        [ram, minRam].some(
          (v) => v != null && (!Number.isInteger(v) || v < 1 || v > 4096),
        )
      )
        throw Error('Check the item and requirements')
      const offer = {
        id: randomUUID(),
        owner: clean(owner, 22),
        item: clean(item),
        wants: clean(wants),
        location: clean(location),
        condition,
        minCondition,
        ram,
        minRam,
        alternative: alternative ? clean(alternative) : undefined,
      }
      records.push({ offer, secret })
      save()
      return offer
    }
    const row = records.find((r) => r.offer.id === id)
    if (!row) throw Error('Offer unavailable')
    if (['request', 'status', 'cancel'].includes(op)) {
      if (!uuid(token)) throw Error('Invalid proposal')
      if (op === 'request') {
        if (row.request && row.request.status !== 'declined')
          throw Error('An owner is already reviewing this item')
        const { item, condition, location, ram } = body.incoming || {}
        const terms = row.offer
        if (
          ![terms.wants, terms.alternative].some(
            (v) => v && v.toLowerCase() === clean(item).toLowerCase(),
          ) ||
          terms.location.toLowerCase() !== clean(location).toLowerCase() ||
          grades.indexOf(condition) < grades.indexOf(terms.minCondition) ||
          (item.toLowerCase() === 'laptop' &&
            (!Number.isInteger(ram) ? 0 : ram) < (terms.minRam || 0))
        )
          throw Error('Incompatible proposal')
        row.request = {
          token,
          incoming: {
            item: clean(item),
            condition,
            location: clean(location),
            ram: Number.isInteger(ram) ? ram : undefined,
          },
          status: 'pending',
          expires: now + 600000,
        }
        save()
      }
      if (row.request?.token !== token)
        throw Error('Proposal expired or unavailable')
      if (op === 'cancel') {
        delete row.request
        save()
        return { status: 'cancelled' }
      }
      return { status: row.request.status, expires: row.request.expires }
    }
    if (!uuid(secret) || secret !== row.secret)
      throw Error('Only the owner can manage this item')
    if (op === 'withdraw') {
      records.splice(records.indexOf(row), 1)
      save()
      return { removed: true }
    }
    if (op === 'decision') {
      if (
        row.request?.token !== token ||
        !row.request ||
        !['approved', 'declined'].includes(body.status)
      )
        throw Error('Proposal changed')
      row.request.status = body.status
      save()
    } else if (op !== 'mine') throw Error('Unknown operation')
    return { offer: row.offer, request: row.request }
  }
}
