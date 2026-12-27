import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'
import registry from '../agents/registry.json' with { type: 'json' }
const questions = {
  intent:
    'Saya ingin barter. Informasi apa yang harus saya lengkapi sebelum ada draf?',
  compatibility:
    'Adakah syarat yang dapat diperiksa terhadap penawaran yang tersedia saat ini?',
  negotiation:
    'Apakah ada alternatif yang pemiliknya izinkan dalam inventaris saat ini?',
  recovery: 'Apakah ada usulan sebelumnya yang perlu dihitung ulang saat ini?',
  explanation:
    'Apakah ada siklus pertukaran yang sudah dihitung dan dapat dijelaskan sekarang?',
}
const browser = await chromium.launch()
const outcomes = []
async function run(agent) {
  const p = await browser.newPage()
  const { port, id } = agent
  try {
    await p.goto('http://localhost:' + (port || 5178))
    await p.waitForFunction(() => window.__nsweb)
    if (!port) {
      await p
        .getByRole('button', { name: 'Search network', exact: true })
        .click()
      await p.getByRole('button', { name: 'Allow and search' }).click()
      await p.getByRole('dialog', { name: 'Network inventory' }).waitFor()
      await p
        .getByRole('button', { name: 'Close', exact: true })
        .first()
        .click()
    }
    const q = port
      ? 'Baca website_read_exchange. Berapa jumlah penawaran aktif di situs ini sekarang? Jawab singkat.'
      : 'Panggil tool agen ' +
        id +
        ' sekali untuk menjawab pertanyaan berikut berdasarkan keadaan sekarang. Jangan hubungi situs lain dan jangan membuat penawaran. ' +
        questions[id]
    const result = await p.evaluate(async (q) => {
      const { engine, trace } = window.__nsweb
      engine.onConsent = async () => 'decline'
      const reply = await engine.run(q)
      const end = trace.events.filter((e) => e.phase === 'end')
      return {
        responded: !!reply.trim(),
        agents: end
          .filter((e) => e.kind === 'agent' && e.status === 'ok')
          .map((e) => e.agent),
        tools: end
          .filter((e) => e.kind === 'tool' && e.status === 'ok')
          .map((e) => e.tool),
        models: [
          ...new Set(
            end
              .filter((e) => e.kind === 'model_call' && e.status === 'ok')
              .map((e) => e.respModel),
          ),
        ],
        errors: end.filter((e) => e.status === 'error').length,
      }
    }, q)
    const ok =
      result.responded &&
      result.agents.includes(port ? id + '_exchange_guide' : id)
    const passed =
      ok &&
      result.models.length > 0 &&
      !result.errors &&
      (id === 'intent' || result.tools.includes('website_read_exchange'))
    outcomes.push({ id, passed, ...result })
    console.log(id, passed, result.tools)
  } catch (e) {
    console.log(id, e.message.slice(0, 100))
    outcomes.push({ id, passed: false })
  } finally {
    await p.close()
  }
}
const ids = process.argv.slice(2)
const todo = registry.filter((a) =>
  ids.length
    ? ids.includes(a.id)
    : (a.port && a.id !== 'campusswap') || questions[a.id],
)
try {
  for (let i = 0; i < todo.length; i += 2)
    await Promise.all(todo.slice(i, i + 2).map(run))
} finally {
  await browser.close()
}
await writeFile(
  ids.length ? '.tmp/selected-check.json' : 'docs/skill-checks.json',
  JSON.stringify(outcomes, null, 2),
)
if (outcomes.some((o) => !o.passed)) process.exitCode = 1
