export function registerActions(actions) {
  actions.register({
    name: 'read_exchange',
    description: 'Read only this community public exchange inventory.',
    effect: 'read',
    availability: 'bridge',
    callerOrigins: ['*'],
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: async () => ({
      offers: await (
        await fetch(new URL('../offers.json', import.meta.url))
      ).json(),
    }),
  })
}
