export function registerActions(actions) {
  if (window.loopDraft) {
    const item = { type: 'string', minLength: 1, maxLength: 45 }
    actions.register({
      name: 'draft_exchange',
      description:
        'Prepare a local, unsaved exchange draft for review. Only the user can apply it.',
      effect: 'write',
      inputSchema: {
        type: 'object',
        properties: {
          item,
          wants: item,
          location: item,
          condition: {
            type: 'string',
            enum: ['Fair', 'Good', 'Excellent', 'Like new'],
          },
          minRam: { type: 'integer', enum: [4, 8, 16, 32, 64] },
        },
        required: ['item', 'wants', 'condition', 'location'],
        additionalProperties: false,
      },
      execute: (args) => window.loopDraft(args),
    })
  }
  actions.register({
    name: 'read_exchange',
    description:
      'Read public listings, active requirements and any computed route in this tab. No contact details.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: async () =>
      window.loopState?.() ?? {
        offers: await (
          await fetch(new URL('offers.json', import.meta.url))
        ).json(),
      },
  })
}
