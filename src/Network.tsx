import { useEffect, useRef, useState } from 'react'
import {
  Globe,
  Maximize,
  Minimize,
  Plus,
  Radio,
  Users,
  ArrowLeftRight,
  Scan,
  ZoomIn,
  ZoomOut,
  Package,
  Camera,
  Laptop,
  Bike,
  Headphones,
  BookOpen,
  Footprints,
  Guitar,
  Backpack,
  Tablet,
  BrainCircuit,
  MessageSquareText,
  Telescope,
  ListChecks,
  Handshake,
  RefreshCcw,
  Lightbulb,
} from 'lucide-react'
import { asset, core, type Offer } from './data'
import { direct } from './engine'

const tau = Math.PI * 2
function Orb({ busy, matched }: { busy: boolean; matched: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 200, 200)
    const grad = ctx.createLinearGradient(-55, -28, 50, 30)
    grad.addColorStop(0, '#50ffd0')
    grad.addColorStop(0.42, '#68e3ef')
    grad.addColorStop(0.76, '#9685ff')
    grad.addColorStop(1, '#af79ff')
    let frame = 0,
      last = -100
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function draw(ms: number) {
      if (!reduced) frame = requestAnimationFrame(draw)
      if (ms - last < 32 || document.hidden) return
      last = ms
      const t = ms * (busy ? 0.002 : 0.00058)
      ctx.clearRect(-100, -100, 200, 200)
      ctx.strokeStyle = grad
      ctx.fillStyle = grad
      ctx.globalCompositeOperation = 'lighter'
      for (let k = 0; k < 52; k++) {
        const u = (k / 51) * tau
        ctx.beginPath()
        for (let j = 0; j <= 150; j++) {
          const a = (j / 150) * tau
          const r =
            55 +
            8 * Math.sin(3 * a + t + u * 0.8) +
            5 * Math.sin(a * 2 - t + u) +
            5 * Math.cos(a * 5 - t * 0.6 + u * 0.5)
          const x = r * Math.cos(a),
            y = r * Math.sin(a)
          if (!j) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.lineWidth = k % 6 === 0 ? 0.95 : 0.45
        ctx.globalAlpha = k % 6 === 0 ? 0.53 : 0.29
        ctx.stroke()
      }
      for (let i = 0; i < 520; i++) {
        const a = i * 2.4 + t * (i % 3 === 0 ? 0.6 : -0.3)
        const r = 60 + Math.sin(i * 13) * 12 + Math.sin(3 * a + t + i) * 10
        ctx.globalAlpha = 0.55 + 0.45 * Math.cos(i * 51 + t * 2)
        ctx.fillRect(
          r * Math.cos(a),
          r * Math.sin(a),
          i % 7 ? 1 : 1.7,
          i % 7 ? 1 : 1.7,
        )
      }
    }
    draw(0)
    return () => cancelAnimationFrame(frame)
  }, [busy])
  return (
    <div className="orb">
      <canvas ref={ref} width={400} height={400} />
      {matched ? (
        <strong key={matched}>
          {matched}
          <small>matched</small>
        </strong>
      ) : (
        <img src="/logo.svg" alt="LOOP" />
      )}
    </div>
  )
}
const layout = [
  [13, 44],
  [31, 14],
  [65, 14],
  [87, 43],
  [76, 77],
  [48, 86],
  [21, 76],
]
const icons = [
  Camera,
  Laptop,
  Bike,
  Headphones,
  BookOpen,
  Footprints,
  Guitar,
  Backpack,
  Tablet,
]
const dust = Array.from({ length: 185 }, (_, i) => ({
  left: Math.sin(i * 46) * 49 + 50 + '%',
  top: Math.sin(i * 12.57 + Math.cos(i * 18) * 68) * 49 + 50 + '%',
  animationDelay: -i * 0.31 + 's',
  opacity: 0.24 + (i % 8) * 0.08,
}))
type Props = {
  data: Offer[]
  route: Offer[]
  busy: boolean
  pick: (o: Offer) => void
  connect: () => void
  active: string
  checked: number
  ready: boolean
  inspect: (id: string) => void
  approved: Set<string>
  message: string
}
export function Network({
  data,
  route,
  busy,
  pick,
  connect,
  approved,
  active,
  checked,
  ready,
  inspect,
  message,
}: Props) {
  const [full, expand] = useState(false),
    [zoom, scale] = useState(1)
  const [focus, setFocus] = useState('')
  useEffect(() => {
    if (!full) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [full])
  const ring = route.length > 0
  const sorted = ring ? route : core
  const size = sorted.length
  const points = sorted.map((_, i) => {
    if (i >= size)
      return [6 + ((i - size) % 2) * 88, 10 + Math.floor((i - size) / 2) * 26]
    if (size === 7 && !ring) return layout[i]
    const a =
      (i * tau) / size + Math.PI + (size === 3 ? 0.01 : size % 2 ? 0 : 0.37)
    return [
      50 + Math.cos(a) * (data.length > size ? 28 : 36),
      47 + Math.sin(a) * 35,
    ]
  })
  const edges = points.slice(0, size).flatMap(([x, y], i) => {
    const j = (i + 1) % size,
      [ex, ey] = points[j]
    const mx = (x + ex) * 0.5,
      my = (y + ey) * 0.5
    const path =
      size === 2
        ? 'M' +
          x +
          ' ' +
          y +
          ' Q50 ' +
          (i === 0 ? -12 : 110) +
          ' ' +
          ex +
          ' ' +
          ey
        : 'M' +
          x +
          ' ' +
          y +
          ' Q' +
          (mx + (mx - 50) * 0.18) +
          ' ' +
          (my + (my - 48) * 0.19) +
          ' ' +
          ex +
          ' ' +
          ey
    const line =
      'M' +
      x +
      ' ' +
      y +
      ' Q' +
      ((x + 50) / 2 + (48 - y) * 0.26) +
      ' ' +
      ((y + 48) / 2 + (x - 50) * 0.14) +
      ' 50 48'
    return [
      { d: line, i, j: -1 },
      { d: path, i, j },
    ]
  })
  return (
    <section
      className={
        'network panel ' +
        (full ? 'expanded ' : '') +
        (busy ? 'busy ' : '') +
        (ring ? 'solved' : '')
      }
    >
      <div className="paneltop">
        <h2>
          <Radio className="mint" size={21} />
          {ring ? 'Exchange loop' : 'Agent network'}
          <span className="live">
            <i />{' '}
            {ring
              ? 'Matched'
              : active
                ? 'Running'
                : ready
                  ? 'Ready'
                  : 'Loading'}
          </span>
        </h2>
        <div className="row">
          <button
            className="outline compact"
            aria-label="Connect site"
            onClick={connect}
            disabled={busy}
          >
            <Plus size={16} />
            <span>Connect site</span>
          </button>
          <button
            className="icon"
            aria-label={full ? 'Exit full screen' : 'Full screen'}
            onClick={() => expand(!full)}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      {ring && <div className="shock" key={size} />}
      <div className="sky">
        {dust.map((s, i) => (
          <i key={i} style={s} />
        ))}
      </div>
      <div className="space">
        <div className="plane" style={{ transform: 'scale(' + zoom + ')' }}>
          <div className="orbit" />
          <div className="orbit outer" />
          <svg
            className="wires"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <linearGradient
                id="wire"
                gradientUnits="userSpaceOnUse"
                x1="18"
                y1="60"
                x2="84"
                y2="42"
              >
                <stop stopColor="#50f9bf" />
                <stop offset=".45" stopColor="#5bdaec" />
                <stop offset="1" stopColor="#9576ff" />
              </linearGradient>
            </defs>
            {edges.map(({ d, i, j }, n) => {
              const hi =
                focus && (sorted[i]?.id === focus || sorted[j]?.id === focus)
              const color = ring || points[i][0] < 50 ? '#58fbc4' : '#a284ff'
              return (
                <g
                  key={n}
                  className={
                    (j === -1 ? 'spoke' : !ring && j === 0 ? 'gap' : 'edge') +
                    (hi ? ' hi' : '')
                  }
                >
                  <path
                    d={d}
                    style={{
                      animationDelay:
                        ring && j !== -1 ? (size - i) * 0.08 + 's' : '0s',
                    }}
                    vectorEffect="non-scaling-stroke"
                    fill="none"
                    stroke={ring ? '#55f5bc' : 'url(#wire)'}
                  />
                  <ellipse
                    rx={j === -1 ? 0.31 : 0.38}
                    ry={j === -1 ? 0.65 : 0.8}
                    fill="white"
                    style={{
                      filter:
                        'drop-shadow(0 0 0.6px ' +
                        color +
                        ') drop-shadow(0 0 1px ' +
                        color +
                        ')',
                    }}
                  >
                    <animateMotion
                      path={d}
                      dur={(busy ? 1.2 : 3.7 + (n % 4) * 0.6) + 's'}
                      begin={-n * 1.33 + 's'}
                      repeatCount="indefinite"
                      keyPoints={j === -1 ? '0;1' : '1;0'}
                      keyTimes="0;1"
                      calcMode="linear"
                    />
                  </ellipse>
                </g>
              )
            })}
          </svg>
          <Orb busy={busy} matched={route.length} />
          {sorted.map((o, i) => {
            const [x, y] = points[i],
              Icon =
                'item' in o
                  ? icons[asset(o.item)] || Package
                  : [
                      BrainCircuit,
                      MessageSquareText,
                      Telescope,
                      ListChecks,
                      Handshake,
                      RefreshCcw,
                      Lightbulb,
                    ][i]
            return (
              <button
                key={o.id}
                aria-label={'item' in o ? o.owner + ' · ' + o.item : o.label}
                className={
                  'person ' +
                  (active === o.id ? 'thinking ' : '') +
                  (x < 50 || ring ? 'green ' : 'purple ') +
                  (i >= size ? 'outsider ' : '') +
                  (approved.has(o.id) ? 'approved' : '')
                }
                style={{ left: x + '%', top: y + '%' }}
                onClick={() => ('item' in o ? pick(o) : inspect(o.id))}
                onMouseEnter={() => setFocus(o.id)}
                onMouseLeave={() => setFocus('')}
                onFocus={() => setFocus(o.id)}
                onBlur={() => setFocus('')}
              >
                <div className="portrait">
                  {'item' in o ? (
                    <>
                      {o.owner[0]}
                      <span>
                        <Icon />
                      </span>
                    </>
                  ) : (
                    <Icon className="coreicon" />
                  )}
                </div>
                <b>{'item' in o ? o.owner : i ? o.label : 'Orchestrator'}</b>
              </button>
            )
          })}
        </div>
      </div>
      {message && (
        <div className="scanmsg" role="status">
          {message}
        </div>
      )}
      <div className="stats">
        <div>
          <Users />
          {data.length} <span>offers</span>
        </div>
        <div>
          <Globe />
          {checked} <span>sites checked</span>
        </div>
        <div>
          <ArrowLeftRight />
          {direct(data)} <span>direct matches</span>
        </div>
        <aside>
          <button
            aria-label="Zoom out"
            disabled={zoom <= 0.75}
            onClick={() => scale(zoom - 0.125)}
          >
            <ZoomOut />
          </button>
          <button aria-label="Reset zoom" onClick={() => scale(1)}>
            <Scan />
          </button>
          <button
            aria-label="Zoom in"
            disabled={zoom >= 1.125}
            onClick={() => scale(zoom + 0.125)}
          >
            <ZoomIn />
          </button>
        </aside>
      </div>
    </section>
  )
}

export function Butterfly() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!.getContext('2d')!
    c.setTransform(2, -0.42, 0.42, 2, 200, 180)
    const g = c.createLinearGradient(-65, -40, 55, 25)
    g.addColorStop(0, '#54f9c3')
    g.addColorStop(0.48, '#6cb7ff')
    g.addColorStop(1, '#b379ff')
    c.fillStyle = g
    c.strokeStyle = g
    c.globalCompositeOperation = 'lighter'
    let frame = 0,
      last = -100
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function draw(ms: number) {
      if (!reduced) frame = requestAnimationFrame(draw)
      if (ms - last < 42 || document.hidden) return
      last = ms
      c.clearRect(-140, -140, 280, 280)
      const t = ms * 0.0013
      for (const s of [-1, 1]) {
        for (let k = 0; k < 36; k++) {
          const u = k / 36
          c.beginPath()
          for (let i = 0; i <= 112; i++) {
            const a = (i / 112) * Math.PI
            const radius =
              17 *
              (Math.exp(Math.cos(a)) -
                2 * Math.cos(4 * a) +
                Math.pow(Math.sin(a / 12), 5))
            const x =
              s *
              Math.sin(a) *
              radius *
              (1 + 0.16 * Math.sin(t * 2 + u) - 0.45 * u)
            const y =
              -Math.cos(a) * radius * (1 - 0.28 * u) +
              Math.sin(a * 6 + t + u * 4) * 4
            if (i === 0) c.moveTo(x, y)
            else c.lineTo(x, y)
            if ((i + k) % 4 === 0) {
              c.globalAlpha = 0.5 + 0.44 * Math.sin(t * 2 + i + k)
              c.fillRect(x + 4 * Math.sin(k * i), y + 4 * Math.cos(k * i), 1, 1)
            }
          }
          c.globalAlpha = 0.32
          c.lineWidth = 0.45
          c.stroke()
        }
      }
    }
    draw(0)
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <canvas
      width={400}
      height={340}
      className="butterfly"
      ref={ref}
      aria-hidden
    />
  )
}
