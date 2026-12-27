import './generate.mjs'
import path from 'node:path'
import { createServer, preview } from 'vite'
import { listenCommunity, modelRoute } from '../server/http.mjs'
import agents from '../agents/registry.json' with { type: 'json' }
const prod = process.argv[2] === 'production'
const root = path.resolve(prod ? 'dist' : 'public')
for (const spec of agents.filter((a) => a.port)) listenCommunity(spec, root)
const options = {
  host: '127.0.0.1',
  port: 5178,
  strictPort: true,
  headers: { 'Access-Control-Allow-Origin': '*' },
}
function gateway(server) {
  server.middlewares.use((req, res, next) => {
    if (!modelRoute(req, res)) next()
  })
}
const plugins = [
  {
    name: 'loop-provider',
    configureServer: gateway,
    configurePreviewServer: gateway,
  },
]
const server = prod
  ? await preview({ plugins, preview: options })
  : await createServer({
      plugins,
      server: {
        ...options,
        watch: { ignored: ['**/.reference/**', '**/.tmp/**'] },
      },
    })
if (!prod) await server.listen()
server.printUrls()
