/** Build data-only public Open Agentic Web documents. Never copy contact details. */
export function createExchangeAgent({
  name,
  offers = /** @type {Array<Record<string,any>>} */ ([]),
  router = 'http://localhost:5178/api/v1',
  skills = /** @type {Array<{id:string,instructions:string,description:string}>} */ ([]),
  peers = {},
  requireApproval = true,
  coordinator = false,
}) {
  if (!name || !requireApproval || !Array.isArray(offers))
    throw Error('An agent needs a name, an inventory and explicit approval')
  const network = name.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_exchange'
  const front_man = network + '_guide'
  const listings = offers.map((o, i) => {
    if (
      ![o.item, o.wants, o.location, o.condition].every(
        (v) => typeof v === 'string' && v.trim(),
      ) ||
      o.item === o.wants
    )
      throw Error('Invalid offer')
    const {
      id = String(i),
      owner = 'Member',
      item,
      wants,
      location,
      condition,
      minCondition = 'Good',
      ram,
      minRam,
      alternative,
    } = o
    return {
      id,
      owner,
      item,
      wants,
      location,
      condition,
      minCondition,
      ram,
      minRam,
      alternative,
    }
  })
  const description = coordinator
    ? 'Find and explain circular trades between students across independent websites.'
    : skills[0]?.description ||
      'Read the student exchange offers and item requirements at ' + name + '.'
  const sample_queries = coordinator
    ? [
        'What offers have you checked?',
        'What does CampusSwap offer?',
        'How would the current loop work?',
      ]
    : ['Which items are available?', 'What would the owner accept in return?']
  const links = { version: 1, networks: { [network]: {} } }
  const linking = {
    protocol: 'nsdeploy-link/v1',
    exports: [
      { network, front_man, aliases: [network, front_man], url: network },
    ],
    imports: [],
    link_updates: { mode: 'browser-local' },
  }
  const manifest = {
    brand: name,
    networks: [
      {
        name: network,
        front_man,
        hocon: './' + network + '.network.json',
        description,
        tags: ['exchange'],
        sample_queries,
      },
    ],
    llm_router: {
      base_url: router,
      publisher_funded: true,
      mock: false,
    },
    allowed_peers: [
      ...new Set(Object.keys(peers).map((p) => new URL(p).origin)),
    ],
    peer_policy: { mode: 'closed', deny_origins: [] },
    linking,
    deployment: {
      mode: 'hosted',
      self_contained_runtime: true,
      browser_mock: false,
      direct_byok: false,
      direct_mcp_requires_cors: true,
      public_mcp_facade: false,
    },
    actions: {
      version: 1,
      module: './site-actions.js',
      bridge: './bridge/action-bridge.html',
      agentTools: coordinator
        ? ['read_exchange', 'draft_exchange']
        : ['read_exchange'],
    },
    exchange: {
      version: 1,
      requireApproval,
      offers: './offers.json',
      access: 'public-read',
    },
  }
  const config = {
    metadata: { description, sample_queries },
    llm_config: { model_name: 'LOOP' },
    max_steps: 10,
    link_labels: peers,
    tools: [
      {
        name: front_man,
        function: {
          description,
          parameters: {
            type: 'object',
            properties: {
              request: {
                type: 'string',
                description: 'Plain language request',
              },
            },
            required: ['request'],
          },
        },
        instructions:
          (skills[0]?.instructions ||
            'Read website_read_exchange and report only observed public offers. Never approve or reserve.') +
          (coordinator ? ' Partner directory ' + JSON.stringify(peers) : ''),
        tools: [
          ...skills.slice(1).map((s) => s.id),
          'website_read_exchange',
          ...(coordinator ? ['website_draft_exchange'] : []),
          ...Object.keys(peers),
        ],
      },
      ...skills.slice(1).map((s) => ({
        name: s.id,
        function: {
          description: s.description,
          parameters: {
            type: 'object',
            properties: {
              request: {
                type: 'string',
                description:
                  'Self-contained request and necessary public item terms.',
              },
            },
            required: ['request'],
          },
        },
        instructions: s.instructions,
        tools: s.id === 'intent' ? [] : ['website_read_exchange'],
      })),
      { name: 'website_read_exchange', toolbox: 'website_read_exchange' },
      ...(coordinator
        ? [
            {
              name: 'website_draft_exchange',
              toolbox: 'website_draft_exchange',
            },
          ]
        : []),
    ],
  }
  return {
    'agent-manifest.json': manifest,
    'offers.json': listings,
    'links.json': links,
    '.well-known/nsdeploy.json': linking,
    [network + '.network.json']: config,
    'bridge/agent-manifest.json': {
      networks: [{ name: network }],
      actions: { version: 1, module: './bridge-actions.js' },
    },
  }
}
