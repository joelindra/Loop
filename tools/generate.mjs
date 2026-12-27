import { mkdir, writeFile, readFile, cp } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createExchangeAgent } from '../sdk/index.mjs'
import registry from '../agents/registry.json' with { type: 'json' }
const agents = await Promise.all(
  registry.map(async (spec) => {
    const md = await readFile(spec.skill, 'utf8')
    const parsed = md
      .replaceAll('\r', '')
      .match(/^---\nname: ([\w-]+)\ndescription: (.+)\n---\n([\s\S]+)$/)
    if (!parsed || parsed[1] !== 'loop-' + spec.id)
      throw Error('Invalid skill ' + spec.skill)
    return { ...spec, description: parsed[2], instructions: parsed[3].trim() }
  }),
)
const peers = {}
for (const agent of [...agents.filter((a) => a.port), agents[0]]) {
  const coordinator = !agent.port
  const base = 'http://localhost:' + (agent.port || 5178)
  const root = coordinator ? 'public/' : 'public/sites/' + agent.id + '/'
  const files = createExchangeAgent({
    name: agent.label,
    router: base + '/api/v1',
    coordinator,
    peers: coordinator ? peers : {},
    skills: coordinator ? agents.filter((a) => !a.port) : [agent],
  })
  for (const [file, data] of Object.entries(files)) {
    await mkdir(dirname(root + file), { recursive: true })
    await writeFile(root + file, JSON.stringify(data, null, 2))
  }
  if (!coordinator) {
    peers[base + '/' + files['agent-manifest.json'].networks[0].name] =
      agent.label
    for (const file of [
      'site-actions.js',
      'bridge/bridge-actions.js',
      'bridge/action-bridge.html',
    ])
      await cp('public/' + file, root + file)
    await cp('communities/index.html', root + 'index.html')
    await cp('communities/community.js', root + 'community.js')
  }
}
await writeFile(
  'public/directory.json',
  JSON.stringify(
    agents.map(({ id, label, description, port }) => ({
      id,
      label,
      description,
      port,
    })),
    null,
    2,
  ),
)
