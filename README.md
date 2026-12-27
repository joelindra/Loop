# LOOP — The Internet That Finds Impossible Deals

**Can eight people trade when no two can swap directly?**

LOOP helps students find circular exchanges across community websites. You have a camera and need a laptop. The laptop owner wants a bicycle. The bicycle owner wants your camera. LOOP shows all three people what they would give and receive, then asks each owner to decide.

[Quick start](#quick-start) · [Reproduce the demo](#reproduce-the-demo) · [Agent directory](#agent-directory) · [Connect a website](#connect-a-website) · [Testing](#testing) · [Troubleshooting](#troubleshooting)

![LOOP dashboard showing eight matched offers across a network of nine local sites with zero direct swaps](Devpost/Gallery/01-Eight-way-loop.png)

*Recorded browser test with example listings. The app starts with empty inventories on a fresh installation.*

## Quick start

Use **Node.js 24**, npm and a current desktop browser. The launcher binds to IPv4 loopback and needs ports **5178** and **5181–5189**. Run these commands from the project root.

```sh
npm ci
npm run dev
```

Open [LOOP on localhost](http://localhost:5178/). Choose **Search network → Allow and search**. A fresh workspace should report **9 sites checked**, **0 public offers** and **0 unavailable**. Existing listings survive restarts.

**No model key is needed** to publish listings, search inventories, calculate trades or review proposals. To use **My Agent**, follow [Model setup](#model-setup).

For a local preview of the compiled app, stop the development launcher with Ctrl+C and run the following commands.

```sh
npm run build
npm start
```

Use one launcher at a time. Both start the coordinator, model gateway and nine community listeners. Running Vite by itself or serving only `dist/` leaves out the inventory and approval services. Rebuild before previewing changes.

## Reproduce the demo

Use a clean workspace for the exact counts below. This walkthrough writes actual local listings through the community forms. Use test aliases and withdraw the listings afterward. There is no automatic seeding or approval.

### 1. Create the first seven offers

On [LOOP](http://localhost:5178/), select **Create exchange**. Offer a **Digital camera** in **Excellent** condition, request a **Laptop** with at least **16 GB** of RAM, enter **Bandung** and save.

Open the first six community links below in separate tabs. Use **Bandung**, **Excellent** condition and **Good** minimum condition for every listing. Publish each offer on its own site. Keep the tabs in the same browser profile so you can review each request.

| Site | Alias | Offers | Wants | Additional terms |
| --- | --- | --- | --- | --- |
| [CampusSwap](http://localhost:5181/) | Mira | Laptop | Bicycle | Set offered RAM to 16 GB |
| [BikeClub](http://localhost:5189/) | Leo | Bicycle | Headphones | |
| [SoundHub](http://localhost:5183/) | Kai | Headphones | Textbooks | |
| [BookShare](http://localhost:5184/) | Ana | Textbooks | Sneakers | |
| [Stride](http://localhost:5185/) | Noah | Sneakers | Guitar | Enter Backpack under **Also accept** |
| [MusicRoom](http://localhost:5186/) | Eli | Guitar | Backpack | |
| [TrailSwap](http://localhost:5187/) | Zoe | Backpack | Digital camera | **Wait until step 2** |

Return to LOOP and choose **Find a Loop → Allow and search**. Six public offers plus your private camera make seven offers. **What if?** shows the missing backpack. There is no complete cycle yet.

### 2. Close the circle

Publish Zoe's offer on TrailSwap. Run **Find a Loop** again. The result should be **8 needs matched**, **0 direct matches** and **$0 cash**. Open **Review exchange** to inspect the terms.

Each arrow below points from an owner to the person supplying what that owner needs. For example, Mira gives you the laptop and receives Leo's bicycle.

```mermaid
flowchart LR
  You -->|Laptop| Mira
  Mira -->|Bicycle| Leo
  Leo -->|Headphones| Kai
  Kai -->|Textbooks| Ana
  Ana -->|Sneakers| Noah
  Noah -->|Guitar| Eli
  Eli -->|Backpack| Zoe
  Zoe -->|Camera| You
```

Use **What if?** to remove the TrailSwap backpack from the preview. The number of matched needs drops to zero. Closing the preview leaves every listing unchanged.

### 3. Test a decline and recovery

1. In **Review exchange**, choose **Approve and request owner reviews**. Leave LOOP open.
2. On CampusSwap, choose **Approve and hold**. On MusicRoom, choose **Decline proposal**.
3. Allow a few seconds for LOOP to poll the sites. Noah accepts a backpack as an alternative, so the solver can skip Eli's guitar. The new proposal starts at **0 of 7 approved**.
4. Request reviews again. Approve the revised terms in the six remaining community tabs to see **7 of 7 approved**. Each site holds its own listing until cancellation or the ten-minute request deadline.
5. Choose **Cancel requests and release holds** in LOOP. Use **Withdraw listing** on each test site, including MusicRoom. On the dashboard, choose **Edit → Remove local terms**.

| Inspect a missing offer | Ask a partner for information | Recover after a decline |
| --- | --- | --- |
| [![Removing the backpack breaks the cycle](Devpost/Gallery/02-Missing-link.png)](Devpost/Gallery/02-Missing-link.png) | [![CampusSwap answers a permitted question about a laptop](Devpost/Gallery/03-Partner-agent.png)](Devpost/Gallery/03-Partner-agent.png) | [![Seven-person route awaiting fresh approvals](Devpost/Gallery/04-Recovery.png)](Devpost/Gallery/04-Recovery.png) |

## Model setup

The browser sends model requests to the local Node gateway at `/api/v1/chat/completions`. The gateway uses the model alias `LOOP` and a **fixed private upstream URL** defined in [server/provider.mjs](server/provider.mjs). The upstream must be reachable from the computer running Node. A key alone does not provide network access.

The current upstream uses HTTP. Keep the launcher on a trusted private network. For another deployment, review the endpoint and model settings in the provider module before supplying a credential. The upstream must support chat completions, tool calls and streaming.

Set `LOOP_API_KEY` in the server process environment before starting the launcher. The gateway reads the environment directly. It does not load a project `.env` file itself. Keep credentials out of `VITE_*` variables, browser code, public manifests and chat prompts.

**PowerShell 7** — set a key for this terminal session

```powershell
$env:LOOP_API_KEY = Read-Host 'LOOP API key' -MaskInput
npm run dev
```

**Bash** — set a key for this terminal session

```bash
read -rsp 'LOOP API key: ' LOOP_API_KEY
echo
export LOOP_API_KEY
npm run dev
```

**Windows fallback** — if the environment variable is absent, the gateway reads an encrypted file belonging to the current Windows user. To create or replace it, run the following in Windows PowerShell and restart the launcher.

```powershell
$folder = Join-Path $env:LOCALAPPDATA 'LoopExchange'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
Read-Host 'LOOP API key' -AsSecureString |
  ConvertFrom-SecureString |
  Set-Content -Encoding ascii -LiteralPath (Join-Path $folder 'provider.dpapi')
```

Open **My Agent** and try one of these requests.

- “Ask CampusSwap which laptop is available and what its owner wants in return.”
- “Use Discovery to report how many sites responded, how many failed and how many public offers were found.”
- “Explain the current route and tell me whose approvals are still missing.”

The browser requests permission before contacting a partner agent. A provider may report the underlying model name in the trace. The **Ready** indicator reflects runtime initialization. A successful answer and tool trace verify the provider connection.

## How LOOP works

| Step | Component | Responsibility |
| --- | --- | --- |
| Describe an exchange | [React dashboard](src/main.tsx) | Saves private exchange terms in the coordinator's browser storage. |
| Ask an agent | [Browser integration](src/agents.ts) | Boots the Cognizant runtime, delegates questions, surfaces activity and prepares drafts for review. |
| Discover offers | [Discovery client](src/discovery.ts) | Reads manifests, network definitions, links and public inventories after permission. Counts failed sites separately. |
| Find a cycle | [TypeScript solver](src/engine.ts) | Builds a directed graph of compatible offers and searches for a cycle that includes the requester. |
| Review and recover | [Approval controller](src/approvals.ts) | Sends incoming terms, polls for decisions and cancels outstanding requests when the route fails. |
| Manage listings | [Community service](server/inventory.mjs) | Checks owner permissions, validates proposals and persists listings and temporary holds. |

### Matching rules

- A recipient and supplier must have different listing IDs and the same city. City and item comparisons ignore case. Use consistent item names across sites.
- The supplied item must match the requested item or an explicitly accepted alternative. Condition ranks from **Fair** through **Good**, **Excellent** and **Like new**. A laptop must also meet any minimum RAM requirement.
- A direct match is a reciprocal pair. The dashboard counts all such pairs in the current snapshot. A cycle can satisfy several people even when that count is zero.
- The solver explores cycles of up to **12 listings** with a budget of **50,000 recursive visits**. It prefers longer cycles, then more first-choice items. The search budget can limit results on dense graphs.
- The language model can explain a route or propose a draft. The solver determines compatibility. Only the owners can approve.

### Data and consent

| Data | Location and scope |
| --- | --- |
| Private exchange terms | `localStorage` under `loop:terms` on the coordinator origin. |
| Public listings | Each community serves its own available listings at `/offers.json`. Use an alias, city and item details only. |
| Owner access | Each community stores a listing ID and owner secret under `loop:owner` in its browser origin. Keep the same hostname and profile. Clearing storage can remove your ability to manage a listing. |
| Inventory and requests | The Node service writes `~/.loop-exchange/communities/<site-id>.json` under the server user's home directory. These files contain private capabilities. Keep them outside the repository. |
| Model input | Chat can send the question, relevant exchange terms and tool results to the configured provider. A normal inventory scan makes no model call. |

The coordinator polls while the page is open. Closing it attempts to release requests. A network failure can delay release until expiry. Approvals are temporary holds. LOOP does not handle payment, identity verification, shipping or physical handover.

## Agent directory

[agents/registry.json](agents/registry.json) defines **seven core roles** and **nine community agents**. Each role has a separate `SKILL.md`. The generator compiles those instructions into the public network definitions.

| Core skill | Job |
| --- | --- |
| [Orchestrator](agents/core/loop-orchestrator/SKILL.md) | Routes a request to the appropriate specialist or partner. |
| [Intent](agents/core/loop-intent/SKILL.md) | Extracts the offered item, requirements and missing details. |
| [Discovery](agents/core/loop-discovery/SKILL.md) | Audits scan coverage and distinguishes empty inventories from unavailable sites. |
| [Compatibility](agents/core/loop-compatibility/SKILL.md) | Checks the user's constraints against observed listings. |
| [Negotiation](agents/core/loop-negotiation/SKILL.md) | Identifies alternatives the owner has already allowed. |
| [Recovery](agents/core/loop-recovery/SKILL.md) | Compares routes after a decline or withdrawal. |
| [Explanation](agents/core/loop-explanation/SKILL.md) | Describes transfers and outstanding decisions. |

| Community | Local port | Inventory focus |
| --- | ---: | --- |
| [CampusSwap](agents/communities/loop-campusswap/SKILL.md) | 5181 | Computers and student electronics |
| [GearCircle](agents/communities/loop-gearcircle/SKILL.md) | 5182 | Equipment and mobility gear |
| [SoundHub](agents/communities/loop-soundhub/SKILL.md) | 5183 | Headphones and audio equipment |
| [BookShare](agents/communities/loop-bookshare/SKILL.md) | 5184 | Books |
| [Stride](agents/communities/loop-stride/SKILL.md) | 5185 | Footwear and sports equipment |
| [MusicRoom](agents/communities/loop-musicroom/SKILL.md) | 5186 | Musical instruments and accessories |
| [TrailSwap](agents/communities/loop-trailswap/SKILL.md) | 5187 | Backpacks and outdoor gear |
| [StudyKit](agents/communities/loop-studykit/SKILL.md) | 5188 | Tablets and study supplies |
| [BikeClub](agents/communities/loop-bikeclub/SKILL.md) | 5189 | Bicycles |

## Connect a website

LOOP uses the [Open Agentic Web runtime](https://github.com/cognizant-ai-labs/agentic-web) and a LOOP v1 inventory extension. Inspect the local [manifest](http://localhost:5178/agent-manifest.json), [network definition](http://localhost:5178/loop_exchange.network.json), [directory](http://localhost:5178/directory.json) and [linking metadata](http://localhost:5178/.well-known/nsdeploy.json) while the launcher is running.

1. Use [@loop/exchange-sdk](sdk/README.md) to generate the site's public JSON documents. Its README includes a working generation example and the runtime and bridge files to host.
2. Serve the site over HTTPS or local loopback. Allow cross-origin reads of the public JSON files. Use stable listing IDs and at most **12 public offers per site**.
3. In LOOP, select **Connect site**, enter the directory or manifest URL and choose **Allow and discover**. The client checks the network entry point, read action, approval policy and offer fields.
4. Run **Search all sites** to include the new inventory. Up to **four additional sites** can be connected per session. External sites support discovery only. Routes containing external listings cannot send review requests.

**Deployment scope.** The bundled community origins run in a single local Node process with separate inventories. The launcher is a development and preview environment. A public deployment needs public HTTPS origins, updated manifests and origin checks, protected model access, and durable owner authentication and storage.

## Development

| Path | What to edit |
| --- | --- |
| [src/](src/) | Dashboard, graph animation, solver, discovery, agent integration and review flow |
| [agents/](agents/) | Registry and the 16 skill definitions |
| [communities/](communities/) | Shared community publishing and review UI |
| [server/](server/) | HTTP routing, inventory operations and server-side model gateway |
| [sdk/](sdk/) | Public manifest and network generator |
| [public/runtime/](public/runtime/) | Vendored browser runtime, bundled dependencies and upstream notices |
| [public/bridge/](public/bridge/) and [site-actions.js](public/site-actions.js) | Public read bridge and local website actions |
| [tools/](tools/) | Launcher, network generation and product artwork export |
| [tests/](tests/) | Unit, browser and live provider checks |

**Editing skills.** Keep the front matter in the order `name`, then `description`. The name must equal `loop-<registry-id>`. Restart the development launcher after changing a skill, registry entry or community template. Run `node tools/generate.mjs` to regenerate the public documents separately.

**Version control.** Commit the lockfile, skills, templates, product assets, runtime bundles and license notices. The generator recreates the public site copies and JSON documents during startup and build. The vendored files under `public/runtime/generated/` are required inputs. The [ignore rules](.gitignore) exclude local secrets, test reports, build output, recordings and submission drafts. Four approved gallery images are kept for this README.

## Testing

Run the offline checks from the project root.

```sh
npm test
npm run build
```

The unit tests cover empty inventories, cycles of two through twelve participants, removal and recovery, item constraints, SDK field filtering and owner-only decisions. They use isolated temporary storage. The build regenerates the site files, type-checks the project and bundles it with Vite.

For browser tests, keep `npm run dev` or `npm start` running in another terminal. Install Chromium once.

```sh
npx playwright install chromium
npm run test:browser
```

The browser suite checks startup, consent, all nine community origins, skill dialogs and a mobile viewport. It uses a fresh browser context and reads the running inventories.

**Optional live checks** contact the configured provider and may incur usage costs. They read public inventory and do not publish listings or approve trades.

| Command | Checks | Local output |
| --- | --- | --- |
| `npm run test:live` | Coordinator, CampusSwap consent and tool trace, Discovery coverage | `docs/live-check.json` |
| `npm run test:skills` | Remaining five core specialists and eight community agents, two at a time | `docs/skill-checks.json` |
| `npm run test:skills -- intent bikeclub` | Selected role IDs. Run the browser suite first to create `.tmp/`. | `.tmp/selected-check.json` |

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Port already in use | Stop the other LOOP launcher or release the affected port. The directory uses fixed local ports. |
| Nine sites checked, zero offers | Publish on a community website. Saving your private terms alone does not create a public listing. |
| A site is unavailable | Start the full launcher. For external sites, check the manifest path, JSON content type, CORS and redirects. |
| Offers exist but there is no loop | Check the city, spelling, minimum grade and laptop RAM. Use **What if?** to inspect missing suppliers. |
| Chat fails while search works | Verify private network access, the gateway credential and the upstream model alias. Restart the launcher after changing the key. |
| An approval button is missing | Reopen the original community tab in the publishing browser profile. Check whether the proposal expired, changed or includes a read-only external site. |
| Changes are missing in preview | Stop the launcher, run `npm run build`, then `npm start`. |

## License and credits

LOOP and its [exchange SDK](sdk/LICENSE) use the [MIT License](LICENSE). The browser runtime and action bridge are adapted from [Cognizant's Agentic Web example](https://github.com/cognizant-ai-labs/agentic-web/tree/a5efcf59148eebb7f37a97874532f9f6d03637df/examples/guesthouse_agentified). Preserve the [runtime license](public/runtime/LICENSE.txt) and [Agentic Web license](public/runtime/AGENTIC-WEB-LICENSE.txt) when redistributing them. See [asset credits and export instructions](docs/assets.md) for the product illustrations.
