import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import registry from '../agents/registry.json' with { type: 'json' }
import { mkdir } from 'node:fs/promises'
await mkdir('.tmp', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
page.setDefaultTimeout(7000)
const click = (name) =>
  page.getByRole('button', { name, exact: true }).first().click()
const errors = [],
  requests = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (new URL(r.url()).port > 5180) requests.push(r.url())
})
page.on('response', (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url())
})
try {
  await page.goto('http://localhost:5178/')
  await page.waitForFunction(() => window.__nsweb)
  for (const a of registry.filter((s) => !s.port)) {
    await page
      .locator('.network')
      .getByRole('button', { name: a.label, exact: true })
      .click()
    const copy = await page.locator('dialog p').innerText()
    assert.ok(copy.length > 10)
    await click('Close')
  }
  assert.deepEqual(requests, [])
  await click('Search network')
  await click('Allow and search')
  await page.getByRole('dialog', { name: 'Network inventory' }).waitFor()
  console.log(await page.locator('dialog').innerText())
  assert.equal(
    await page.evaluate(
      () => window.loopState().coverage.filter((s) => s.checked).length,
    ),
    9,
  )
  assert.equal(await page.evaluate(() => window.loopState().myTerms), null)
  await click('Close')
  await click('Create exchange')
  await page.locator('dialog form').waitFor()
  assert.equal(await page.locator('dialog input').first().inputValue(), '')
  await click('Close')
  await page.setViewportSize({ width: 390, height: 870 })
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  )
  for (const { port, label } of registry.filter((a) => a.port)) {
    await page.goto('http://localhost:' + port + '/')
    await page.waitForFunction(() => window.__nsweb)
    assert.equal(await page.title(), label)
    assert.equal(await page.locator('form input').first().inputValue(), '')
    assert.equal(
      await page.evaluate(
        () => window.__nsweb.engine.top.network.config.llm_config.model_name,
      ),
      'LOOP',
    )
  }
  assert.deepEqual(errors, [])
  console.log('PASS: boot, skills, consent, 9 inventories and partner runtimes')
} catch (e) {
  console.log(errors)
  await page.screenshot({ path: '.tmp/checkfail.png' })
  throw e
} finally {
  await browser.close()
}
