import registry from '../agents/registry.json'
export type Offer = {
  id: string
  owner: string
  remoteId?: string
  item: string
  wants: string
  condition: string
  location: string
  site: string
  ram?: number
  minRam?: number
  minCondition?: string
  alternative?: string
  url?: string
}
export const core = registry.filter((a) => !a.port)
export const sites = registry
  .filter((a) => a.port)
  .map((a) => ({ ...a, url: 'http://localhost:' + a.port + '/' }))
export const items = [
  'Digital camera',
  'Laptop',
  'Bicycle',
  'Headphones',
  'Textbooks',
  'Sneakers',
  'Guitar',
  'Backpack',
  'Tablet',
]
export const grades = ['Fair', 'Good', 'Excellent', 'Like new']
export const asset = (item: string) =>
  items.findIndex((label) => label.toLowerCase() === item.toLowerCase())
export function need(o: Offer) {
  return o.wants.toLowerCase() === 'laptop' && o.minRam
    ? o.minRam + ' GB RAM minimum'
    : (o.minCondition || 'Good') + ' condition or better'
}
export function detail(o: Offer) {
  return (
    o.condition +
    ' condition' +
    (o.item.toLowerCase() === 'laptop' && o.ram
      ? ' · ' + o.ram + ' GB RAM'
      : '')
  )
}
