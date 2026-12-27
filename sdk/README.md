# @loop/exchange-sdk

Generate the public documents for a LOOP-compatible Open Agentic Web community. This is a local package. Run `npm install /path/to/LOOP/sdk` from your site project or use the relative import from the example below.

```js
import { createExchangeAgent } from '@loop/exchange-sdk'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const docs = createExchangeAgent({
  name: 'Campus Exchange',
  offers: [],
  router: process.env.LOOP_ROUTER_URL,
  requireApproval: true
})
for (const [path, data] of Object.entries(docs)) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify(data, null, 2))
}
```

Set `LOOP_ROUTER_URL` to the browser-facing base URL of a server-side LOOP model proxy. Keep provider credentials on that server. Run this in an empty staging folder. The generated inventory starts empty. Use a server handler for `offers.json` when listings come from a database. Copy `public/runtime`, `public/site-actions.js`, `public/bridge/action-bridge.html` and `public/bridge/bridge-actions.js` from LOOP alongside the generated data, preserving the paths relative to public. Retain the runtime licenses. Mount the assistant on your own page.

```html
<link rel="agent-manifest" href="./agent-manifest.json">
<div id="agent" style="height:640px"></div>
<script type="module">
  import { boot } from './runtime/index.js'
  await boot('#agent', { originUrl: new URL('./', location.href).href })
</script>
```

Host the site over HTTPS. Serve JSON with the correct MIME type and allow public GET requests via CORS. Enable framing for the read-only action bridge by trusted callers. In LOOP, choose Connect site, enter the site directory URL, review access and choose Allow and discover.

## LOOP v1 extension

The `exchange` entry in the manifest names a same-directory JSON inventory, public-read access and mandatory owner approval. This is a LOOP extension to the [Open Agentic Web profile](https://github.com/cognizant-ai-labs/agentic-web). Use public aliases only. Keep phone numbers, names, addresses, identity data and secrets out of every field. A bridge caller sees public data.

Use unique listing IDs and one offer per owner. Match exact item strings. Conditions in increasing order are Fair, Good, Excellent and Like new. The default minimum is Good. Laptop RAM and minRam use integer GB. An optional alternative names a second acceptable item. The local directory accepts four additional sites and up to twelve offers per site. External imports are read-only. No external reservation is implied.

The package does not host your site, collect credentials, maintain user accounts or approve a trade. Test your published URL with Cognizant's conformance checker.
