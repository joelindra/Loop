import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { accepts, direct, solve } from '../src/engine.ts'
import { inventory } from '../server/inventory.mjs'
import { createExchangeAgent } from '../sdk/index.mjs'
import type { Offer } from '../src/data.ts'

// Generate anonymous graph vertices only in the test process. No user inventory is opened.
function ring(n: number): Offer[] {
  const labels = Array.from({ length: n }, () => randomUUID())
  return labels.map((item, i) => ({
    id: randomUUID(),
    item,
    wants: labels[(i + 1) % n],
    condition: 'Good',
    location: 'A',
    owner: 'X',
    site: 'X',
  }))
}
test('no offers means no cycle or pair', () => {
  assert.deepEqual(solve([]), [])
  assert.equal(direct([]), 0)
})
test('cycle and withdrawal invariants for 2 to 12 participants', () => {
  for (let n = 2; n <= 12; n++) {
    const data = ring(n)
    assert.equal(solve(data).length, n)
    assert.equal(direct(data), n === 2 ? 1 : 0)
    assert.equal(solve(data.slice(1)).length, 0)
    if (n >= 4) {
      data[0].alternative = data[2].item
      data.splice(1, 1)
      assert.equal(solve(data).length, n - 1)
    }
  }
})
test('incompatible constraints break a cycle', () => {
  const [a, b] = ring(2)
  for (const change of [{ condition: 'Fair' }, { location: 'B' }, { id: a.id }])
    assert.equal(accepts(a, { ...b, ...change }), false)
  assert.equal(
    accepts(
      { ...a, wants: 'Laptop', minRam: 16 },
      { ...b, item: 'laptop', ram: 8 },
    ),
    false,
  )
})
test('SDK supports an empty site and excludes owner secrets', () => {
  const options = { name: 'Site', offers: [] }
  assert.deepEqual(createExchangeAgent(options)['offers.json'], [])
  assert.throws(() =>
    createExchangeAgent({ ...options, requireApproval: false }),
  )
  const secret = randomUUID()
  assert.equal(
    JSON.stringify(
      createExchangeAgent({
        name: 'Site',
        offers: [{ ...ring(2)[0], secret }],
      }),
    ).includes(secret),
    false,
  )
})
test('private owner decision, durable inventory, release and withdrawal in isolated storage', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loop-test-'))
  try {
    const [offer, incoming] = ring(2)
    const secret = randomUUID(),
      token = randomUUID()
    const store = inventory('test', dir)
    assert.deepEqual(store('list'), [])
    const { id } = store('publish', { ...offer, secret })
    assert.equal(inventory('test', dir)('list').length, 1)
    assert.ok(!JSON.stringify(store('list')).includes(secret))
    assert.throws(() =>
      store('request', { id, token, incoming: { ...incoming, location: 'B' } }),
    )
    store('request', { id, token, incoming })
    assert.throws(() =>
      store('decision', {
        id,
        token,
        status: 'approved',
        secret: randomUUID(),
      }),
    )
    assert.throws(() => store('request', { id, token: randomUUID(), incoming }))
    assert.equal(store('status', { id, token }).status, 'pending')
    store('decision', { id, secret, token, status: 'approved' })
    assert.equal(store('status', { id, token }).status, 'approved')
    assert.deepEqual(store('list'), [])
    store('cancel', { id, token })
    assert.equal(store('list').length, 1)
    store('withdraw', { id, secret })
    assert.deepEqual(store('list'), [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
