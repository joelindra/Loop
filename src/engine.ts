import type { Offer } from './data.ts'
const grades = ['Fair', 'Good', 'Excellent', 'Like new']
export function accepts(buyer: Offer, seller: Offer) {
  return (
    buyer.id !== seller.id &&
    buyer.location.toLowerCase() === seller.location.toLowerCase() &&
    (buyer.wants.toLowerCase() === seller.item.toLowerCase() ||
      buyer.alternative?.toLowerCase() === seller.item.toLowerCase()) &&
    grades.indexOf(seller.condition) >=
      grades.indexOf(buyer.minCondition || 'Good') &&
    (seller.item.toLowerCase() !== 'laptop' ||
      (seller.ram ?? 0) >= (buyer.minRam ?? 0))
  )
}
export function graph(data: Offer[]) {
  return data.map((a) => data.flatMap((b, i) => (accepts(a, b) ? [i] : [])))
}
export function direct(data: Offer[]) {
  const edges = graph(data)
  return edges.reduce(
    (n, list, i) =>
      n + list.filter((j) => i < j && edges[j].includes(i)).length,
    0,
  )
}
// Paths follow needs. Each member receives from the next member, including the last from the first.
export function solve(data: Offer[], limit = 12) {
  const edges = graph(data)
  const active = new Set([0])
  let best: number[] = [],
    score = -1,
    budget = 50000
  function walk(i: number, priority: number) {
    if (--budget < 0) return
    for (const j of edges[i]) {
      const value =
        priority +
        Number(data[i].wants.toLowerCase() === data[j].item.toLowerCase())
      if (j === 0) {
        if (
          active.size > best.length ||
          (active.size === best.length && value > score)
        ) {
          best = [...active]
          score = value
        }
      } else if (!active.has(j) && active.size < limit) {
        active.add(j)
        walk(j, value)
        active.delete(j)
      }
    }
  }
  if (data.length) walk(0, 0)
  return best.map((i) => data[i])
}

export function unmet(data: Offer[]) {
  const list = new Map<string, number>()
  for (const buyer of data) {
    if (!data.some((o) => accepts(buyer, o))) {
      const name = buyer.wants.toLowerCase()
      list.set(name, (list.get(name) ?? 0) + 1)
    }
  }
  return [...list].sort((a, b) => b[1] - a[1])
}
