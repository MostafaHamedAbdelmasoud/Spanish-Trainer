// Background dots, light and tilt. Everything answers a touch or the pointer, then rests.
const root = document.documentElement
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches

interface Dot { x: number; y: number; dx: number; dy: number; h: number }
interface Wave { x: number; y: number; t: number }
const GAP = 36, REACH = 190
let canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D
let W = 0, H = 0, dots: Dot[] = [], waves: Wave[] = [], frameId = 0, mx = -999, my = -999, rest = '', lit = ''
let last: PointerEvent | null = null

const run = () => { frameId ||= requestAnimationFrame(frame) }
function colours() {
  const c = getComputedStyle(root)
  rest = c.getPropertyValue('--tint').trim() || '#35B6D6'; lit = c.getPropertyValue('--p1').trim()
}
function resize() {
  const k = Math.min(devicePixelRatio || 1, 1.5)
  W = innerWidth; H = innerHeight; canvas.width = W * k; canvas.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0)
  dots = []
  for (let y = GAP / 2, odd = 0; y < H + GAP; y += GAP * 0.87, odd ^= 1) for (let x = odd * GAP / 2; x < W + GAP; x += GAP) dots.push({ x, y, dx: 0, dy: 0, h: 0 })
  colours(); run()
}
function frame(now: number) {
  frameId = 0
  waves = waves.filter(w => now - w.t < 1100)
  let live = waves.length > 0
  const hot: number[][] = [[], [], []]
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = rest; ctx.globalAlpha = 0.34; ctx.beginPath()
  for (const p of dots) {
    let tx = 0, ty = 0, h = 0
    const ax = p.x - mx, ay = p.y - my, d = Math.hypot(ax, ay)
    if (d < REACH) { const f = (1 - d / REACH) ** 2; h = f; tx = ax / (d || 1) * f * 30; ty = ay / (d || 1) * f * 30 }
    for (const w of waves) {
      const age = now - w.t, bx = p.x - w.x, by = p.y - w.y, e = Math.hypot(bx, by), q = 1 - Math.abs(e - age * 0.75) / 80
      if (q > 0) { const f = q * (1 - age / 1100); h = Math.max(h, f * 0.9); tx += bx / (e || 1) * f * 16; ty += by / (e || 1) * f * 16 }
    }
    p.dx += (tx - p.dx) * 0.16; p.dy += (ty - p.dy) * 0.16; p.h += (h - p.h) * 0.16
    if (Math.abs(tx - p.dx) + Math.abs(ty - p.dy) > 0.08 || Math.abs(h - p.h) > 0.008) live = true
    const x = p.x + p.dx, y = p.y + p.dy
    if (p.h > 0.05) hot[Math.min(2, Math.floor(p.h * 3.2))].push(x, y, 1.7 + p.h * 4.2)
    else { ctx.moveTo(x + 1.7, y); ctx.arc(x, y, 1.7, 0, 6.283) }
  }
  ctx.fill(); ctx.fillStyle = lit
  hot.forEach((l, i) => {
    ctx.globalAlpha = 0.3 + i * 0.2; ctx.beginPath()
    for (let j = 0; j < l.length; j += 3) { ctx.moveTo(l[j] + l[j + 2], l[j + 1]); ctx.arc(l[j], l[j + 1], l[j + 2], 0, 6.283) }
    ctx.fill()
  })
  if (live) run()
}
const point = (x: number, y: number) => { if (!calm()) { mx = x; my = y; run() } }

/** One ripple through the dots, from a press, a swipe or a change of screen. */
export function wave(x = last?.clientX ?? innerWidth / 2, y = last?.clientY ?? 0) {
  if (!canvas) return
  colours()
  if (!calm()) { waves.push({ x, y, t: performance.now() }); if (waves.length > 4) waves.shift() }
  run()
}

let tintNow = ''
/** Fades the background to a topic's colour. */
export function setTint(colour: string) {
  if (colour === tintNow) return
  const old = document.querySelector<HTMLElement>('.bg')!
  if (!tintNow || calm()) root.style.setProperty('--tint', colour)
  else {
    old.style.setProperty('--tint', tintNow); root.style.setProperty('--tint', colour)
    const next = old.cloneNode(true) as HTMLElement
    next.style.removeProperty('--tint'); old.after(next)
    next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-in-out' }).onfinish = () => old.remove()
  }
  tintNow = colour; wave()
}

export function enter(el: Element | null, x = 0, y = 10) {
  if (!calm()) el?.animate([{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.3,1)' })
}

let tilted: HTMLElement | null = null, lightId = 0
const flat = () => { tilted?.style.removeProperty('--rx'); tilted?.style.removeProperty('--ry'); tilted = null }
function light() {
  lightId = 0
  const e = last
  if (!e || calm()) return
  const glow = document.getElementById('glow')!
  glow.style.opacity = '1'; glow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
  if (!fine) return
  const tiles = [...document.querySelectorAll<HTMLElement>('.tile')].map(t => [t, t.getBoundingClientRect()] as const).filter(([, q]) => q.bottom > -50 && q.top < innerHeight + 50)
  for (const [t, q] of tiles) { t.style.setProperty('--mx', `${e.clientX - q.left}px`); t.style.setProperty('--my', `${e.clientY - q.top}px`) }
  const hit = (e.target as Element).closest?.<HTMLElement>('.tile[data-tilt], .hero, .flip') ?? null
  const t = hit?.matches('.go, .drag, .home') ? null : hit
  if (t !== tilted) { flat(); tilted = t }
  if (!t) return
  const q = t.getBoundingClientRect(), a = t.classList.contains('flip') ? 5 : 8
  t.style.setProperty('--ry', `${((e.clientX - q.left) / q.width - 0.5) * a}deg`); t.style.setProperty('--rx', `${-((e.clientY - q.top) / q.height - 0.5) * a}deg`)
}
function ripple(e: PointerEvent) {
  const b = (e.target as Element).closest<HTMLButtonElement>('.b, .tile, .ic, nav button')
  if (!b || b.disabled || calm()) return
  const q = b.getBoundingClientRect(), i = document.createElement('span')
  i.className = 'rp'; i.style.left = `${e.clientX - q.left}px`; i.style.top = `${e.clientY - q.top}px`; b.append(i)
  i.animate([{ transform: 'scale(1)', opacity: 0.24 }, { transform: `scale(${q.width / 8})`, opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => i.remove()
}

export function startEffects() {
  canvas = document.getElementById('dots') as HTMLCanvasElement
  ctx = canvas.getContext('2d')!
  resize(); addEventListener('resize', resize)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { colours(); run() })
  document.addEventListener('pointermove', e => { last = e; lightId ||= requestAnimationFrame(light); point(e.clientX, e.clientY) }, { passive: true })
  document.addEventListener('pointerdown', e => { last = e; ripple(e); point(e.clientX, e.clientY); wave(e.clientX, e.clientY); if (!fine) lightId ||= requestAnimationFrame(light) }, { passive: true })
  const off = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && e.type !== 'pointerleave') return
    cancelAnimationFrame(lightId); lightId = 0
    document.getElementById('glow')!.style.opacity = '0'; point(-999, -999); flat()
  }
  document.addEventListener('pointerup', off); document.addEventListener('pointercancel', off); root.addEventListener('pointerleave', off)
}
