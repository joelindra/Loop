import { boot } from './runtime/index.js'
const el = (q) => document.querySelector(q)
const manifest = await (await fetch('./agent-manifest.json')).json()
document.title = el('h1').textContent = manifest.brand
el('#purpose').textContent = manifest.networks[0].description
document.body.style.setProperty(
  '--accent',
  ['#7ce1ff', '#59efc2', '#c4abff', '#ffd48a'][Number(location.port) % 4],
)
for (const select of document.querySelectorAll('form select')) {
  for (const g of ['Fair', 'Good', 'Excellent', 'Like new'])
    select.add(new Option(g, g))
  if (select.name === 'minCondition') select.value = 'Good'
}
function notice(e) {
  el('#notice').textContent = e.message || String(e)
}
async function api(action, data) {
  const response = await fetch('/inventory/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error || 'Request failed')
  return result
}
let last = ''
function show(parent, tag, text, click) {
  const node = document.createElement(tag)
  node.textContent = text
  if (click)
    node.onclick = async () => {
      try {
        node.disabled = true
        await click()
        last = ''
        await load()
      } catch (e) {
        notice(e)
      } finally {
        node.disabled = false
      }
    }
  parent.append(node)
}
async function load() {
  const list = await (
    await fetch('./offers.json', { cache: 'no-store' })
  ).json()
  el('#list').replaceChildren()
  if (!list.length) show(el('#list'), 'p', 'No available offers.')
  for (const o of list)
    show(
      el('#list'),
      'p',
      o.owner +
        ' · ' +
        o.location +
        ' · ' +
        o.item +
        ' (' +
        o.condition +
        (o.ram ? ' · ' + o.ram + ' GB' : '') +
        ') → ' +
        o.wants +
        (o.alternative ? ' or ' + o.alternative : ''),
    )
  const mine = el('#mine')
  const saved = JSON.parse(localStorage.getItem('loop:owner') || 'null')
  if (!saved) {
    mine.replaceChildren()
    el('form').hidden = false
    return
  }
  const { offer, request } = await api('mine', saved)
  el('form').hidden = true
  const revision = JSON.stringify({ offer, request })
  if (revision === last) return
  last = revision
  mine.replaceChildren()
  show(mine, 'h2', 'Your listing · ' + offer.item)
  if (request) {
    const incoming = request.incoming
    show(
      mine,
      'p',
      'Give ' +
        offer.item +
        ' and receive ' +
        incoming.item +
        ' · ' +
        incoming.condition +
        (incoming.ram ? ' · ' + incoming.ram + ' GB' : '') +
        ' · ' +
        incoming.location +
        ' · ' +
        request.status +
        ' until ' +
        new Date(request.expires).toLocaleTimeString(),
    )
    for (const status of ['approved', 'declined']) {
      if (request.status === 'declined' || request.status === status) continue
      show(
        mine,
        'button',
        status === 'approved' ? 'Approve and hold' : 'Decline proposal',
        () => api('decision', { ...saved, token: request.token, status }),
      )
    }
  } else
    show(
      mine,
      'p',
      'No pending proposals. This page checks for updates automatically.',
    )
  show(mine, 'button', 'Withdraw listing', async () => {
    await api('withdraw', saved)
    localStorage.removeItem('loop:owner')
  })
}
el('form').onsubmit = async (e) => {
  e.preventDefault()
  const button = el('form button')
  button.disabled = true
  try {
    const data = Object.fromEntries(new FormData(el('form')))
    for (const field of ['ram', 'minRam'])
      if (data[field]) data[field] = Number(data[field])
      else delete data[field]
    const secret = crypto.randomUUID()
    const { id } = await api('publish', { ...data, secret })
    localStorage.setItem('loop:owner', JSON.stringify({ id, secret }))
    el('form').reset()
    notice('Offer published.')
    await load()
  } catch (e) {
    notice(e)
  } finally {
    button.disabled = false
  }
}
await load().catch(notice)
setInterval(() => {
  if (!document.hidden) load().catch(notice)
}, 4000)
boot('#agent', { originUrl: location.origin }).catch(notice)
