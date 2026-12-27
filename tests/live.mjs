import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
await mkdir('.tmp', { recursive: true })
const browser = await chromium.launch()
const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
p.setDefaultTimeout(95000)
const click = (name) =>
  p.getByRole('button', { name, exact: true }).first().click()
const errors = []
let consent = false,
  scanning = false
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log('page error', e.message)
})
p.on('response', (r) => {
  if (r.status() >= 400) console.log('http', r.status(), r.url())
})
p.on('request', (r) => {
  if (!scanning && !consent && new URL(r.url()).port === '5181')
    errors.push('Partner contacted before consent')
})
try {
  await p.goto('http://localhost:5178')
  await p.waitForFunction(() => window.__nsweb)
  await click('My Agent')
  const send = async (q) => {
    await p.locator('#ns-input').fill(q)
    await p.locator('#ns-send').click()
  }
  await send(
    'Tolong tanyakan langsung ke agen CampusSwap melalui campusswap_exchange. Ada berapa penawaran aktif di CampusSwap sekarang? Baca inventaris publiknya dan jawab singkat dalam bahasa Indonesia.',
  )
  await p.locator('[data-d="allow"]').waitFor({ timeout: 65000 })
  await p.screenshot({ path: '.tmp/consent.png' })
  consent = true
  await p.locator('[data-d="allow"]').click()
  await p.waitForFunction(
    () =>
      window.__nsweb.trace.events.some(
        (e) => e.phase === 'end' && e.kind === 'run',
      ),
    null,
    { timeout: 150000 },
  )
  const summary = async () =>
    await p.evaluate(() =>
      window.__nsweb.trace.events
        .filter(
          (e) =>
            e.phase === 'end' &&
            ['agent', 'tool', 'model_call'].includes(e.kind),
        )
        .map(({ kind, tool, agent, respModel, status, durationMs }) => ({
          kind,
          tool,
          agent,
          respModel,
          status,
          ms: Math.round(durationMs),
        })),
    )
  const first = await summary()
  console.log('Partner check', first)
  assert.ok(
    first.some(
      (e) => e.agent === 'campusswap_exchange_guide' && e.status === 'ok',
    ),
  )
  assert.ok(
    first.some((e) => e.tool === 'website_read_exchange' && e.status === 'ok'),
  )
  await p.waitForTimeout(600)
  await p.screenshot({ path: '.tmp/realchat.png' })
  await click('Close')
  scanning = true
  await click('Search network')
  await click('Allow and search')
  await p
    .getByText(/9 sites checked/)
    .first()
    .waitFor({ timeout: 12000 })
  await click('Close')
  await click('My Agent')
  await send(
    'Gunakan agen spesialis discovery untuk mengaudit cakupan jaringan terbaru. Sebutkan jumlah situs berhasil diperiksa, gagal, dan total penawaran aktif. Jangan kontak situs lain.',
  )
  await p.waitForFunction(
    () =>
      window.__nsweb.trace.events.filter(
        (e) => e.phase === 'end' && e.kind === 'run',
      ).length >= 2,
    null,
    { timeout: 150000 },
  )
  const events = await summary()
  console.log('Specialist check', events.slice(first.length))
  assert.ok(events.some((e) => e.agent === 'discovery' && e.status === 'ok'))
  const { answer, coverage } = await p.evaluate(() => ({
    answer: window.__nsweb.engine.history.at(-1).content,
    coverage: window.loopState().coverage,
  }))
  const expected = [
    coverage.filter((s) => s.checked).length,
    coverage.filter((s) => !s.checked).length,
    coverage.reduce((n, s) => n + (s.publicOffers || 0), 0),
  ]
  const digits = answer.match(/\d+/g)?.map(Number) ?? []
  for (const count of expected) {
    const i = digits.indexOf(count)
    assert.ok(i >= 0, 'Coverage reply omitted or misstated a scan count')
    digits.splice(i, 1)
  }
  assert.deepEqual(errors, [])
  await p.waitForTimeout(500)
  await p.screenshot({ path: '.tmp/realchat2.png' })
  await writeFile(
    'docs/live-check.json',
    JSON.stringify(
      {
        recordedAt: new Date().toISOString(),
        model: 'LOOP',
        consent,
        checked: expected[0],
        failed: expected[1],
        publicOffers: expected[2],
        events,
      },
      null,
      2,
    ),
  )
  console.log('PASS')
} catch (e) {
  await p.screenshot({ path: '.tmp/failed-live.png' })
  console.log(
    await p
      .locator('#ns-msgs')
      .innerText()
      .catch(() => ''),
  )
  throw e
} finally {
  await browser.close()
}
