import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointer } from 'react'
import { calm, wave } from '../effects.ts'
import { BigWord, Button, Glyph, Icon, other, SpeakButton, StarButton, topicIcon, topicStyle, useKeys } from '../ui.tsx'
import { answer, getState, setMeta, useStore } from '../lib/store.ts'
import { finish, type Item, type Session } from '../lib/session.ts'
import type { Rating, Side, Word } from '../lib/types.ts'
import { Removed, Shell } from './Study.tsx'

const FLY = 330

const Chip = ({ word }: { word: Word }) => <span className="chip"><Icon name={topicIcon(word.topic)} />{word.topic}</span>
const Front = ({ word, side, hidden }: { word: Word; side: Side; hidden?: boolean }) => <div className="face" aria-hidden={hidden} style={topicStyle(word.topic)}>
  <Chip word={word} /><Icon className="ghost" name={topicIcon(word.topic)} />{word.isNew && <span className="new">New</span>}<BigWord word={word} side={side} /><span className="hint">Tap to flip</span></div>
const Back = ({ word, side, hidden }: { word: Word; side: Side; hidden: boolean }) => <div className="face k" aria-hidden={hidden} style={topicStyle(word.topic)}>
  <Chip word={word} /><div className="sub" dir="auto">{word[side]}</div><BigWord word={word} side={other(side)} /></div>

export function Cards({ session }: { session: Session }) {
  const { words } = useStore()
  // Each word appears once. Missed ones are offered again on the results screen.
  const queue = session.items
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const [ratings, setRatings] = useState<Record<string, Rating>>({})
  /** Which neighbour shows underneath: 1 next, -1 previous, 0 none */
  const [peek, setPeek] = useState(0)
  const flip = useRef<HTMLDivElement>(null), under = useRef<HTMLDivElement>(null), next = useRef<HTMLSpanElement>(null), prev = useRef<HTMLSpanElement>(null), finger = useRef<HTMLImageElement>(null)
  const drag = useRef<{ x: number; y: number; t: number; on: boolean } | null>(null)
  const flying = useRef(false), swiped = useRef(false), hint = useRef<Animation[]>([])

  const item = queue[at], find = (i?: Item) => i && words.find(w => w.id === i.id)
  const word = find(item), below = queue[at + peek], belowWord = peek ? find(below) : undefined
  const can = (n: number) => n > 0 || at > 0

  const progress = (k: number) => { under.current?.style.setProperty('--us', String(0.95 + 0.05 * k)); under.current?.style.setProperty('--uo', String(Math.min(1, 0.4 + 0.9 * k))) }
  const stamps = (a: number, b: number) => { if (next.current) next.current.style.opacity = String(a); if (prev.current) prev.current.style.opacity = String(b) }
  const endHint = useCallback(() => { if (!hint.current.length) return; hint.current.forEach(a => a.cancel()); hint.current = []; if (!drag.current?.on && !flying.current) setPeek(0) }, [])

  const move = (n: 1 | -1, r = ratings) => {
    if (flying.current || !can(n)) return
    endHint()
    const land = () => { flying.current = false; if (at + n >= queue.length) finish(r); else { setAt(at + n); setOpen(false); setPeek(0) } }
    const f = flip.current
    if (!f || calm()) return land()
    flying.current = true; setPeek(n)
    f.classList.remove('drag', 'home'); f.classList.add('go'); void f.offsetWidth
    under.current?.classList.add('go'); progress(1)
    f.style.transform = `translateX(${n * (f.offsetWidth / 2 + Math.min(innerWidth / 2, 620) + 30)}px) rotate(${n * 11}deg)`; f.style.opacity = '0'
    const b = f.getBoundingClientRect(); wave(b.left + b.width / 2, b.top + b.height / 2)
    timer.current = window.setTimeout(land, FLY)
  }
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  // The card underneath becomes the top card in place, so nothing blinks
  useLayoutEffect(() => {
    const f = flip.current
    if (!f) return
    f.classList.add('snap'); f.classList.remove('go', 'drag', 'home'); f.style.transform = f.style.opacity = ''
    stamps(0, 0); under.current?.classList.remove('go'); progress(0); void f.offsetWidth
    const id = requestAnimationFrame(() => f.classList.remove('snap'))
    return () => { cancelAnimationFrame(id); f.classList.remove('snap') }
  }, [at])

  const turn = () => { if (!flying.current) { endHint(); setOpen(o => !o) } }
  const rate = (rating: Rating) => {
    if (!open || !word || flying.current) return
    answer(word.id, rating)
    const all = { ...ratings, [word.id]: rating }
    setRatings(all)
    move(1, all)
  }
  useKeys((k, e) => {
    if (k === ' ' || (k === 'Enter' && e.target === flip.current)) { e.preventDefault(); turn() }
    else if (k === 'ArrowRight') move(1)
    else if (k === 'ArrowLeft') move(-1)
    else if (k === '1') rate('again'); else if (k === '2') rate('hard'); else if (k === '3') rate('easy')
  })

  const down = (e: ReactPointer) => { swiped.current = false; endHint(); if (e.isPrimary && !e.button && !flying.current) drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, on: false } }
  const slide = (e: ReactPointer) => {
    const g = drag.current, f = flip.current
    if (!g || !f || !e.isPrimary) return
    let dx = e.clientX - g.x
    if (!g.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - g.y)) return
      g.on = swiped.current = true; f.setPointerCapture(e.pointerId); f.classList.remove('go', 'home'); f.classList.add('drag')
    }
    const n = dx > 0 ? 1 : -1
    if (!can(n)) dx *= 0.25
    setPeek(can(n) ? n : 0)
    const k = Math.min(1, Math.abs(dx) / 160)
    under.current?.classList.remove('go'); progress(k); stamps(dx > 0 ? k : 0, dx < 0 && can(-1) ? k : 0)
    f.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`
  }
  const drop = (e: ReactPointer) => {
    const g = drag.current, f = flip.current
    if (!g || !f || !e.isPrimary) return
    drag.current = null
    if (!g.on) return
    const dx = e.clientX - g.x, n = dx > 0 ? 1 : -1
    const far = Math.abs(dx) > Math.min(110, f.offsetWidth * 0.25), fast = Math.abs(dx) > 30 && Math.abs(dx) / (e.timeStamp - g.t) > 0.5
    if (e.type === 'pointerup' && (far || fast) && can(n)) { setMeta({ swiped: (getState().meta.swiped ?? 0) + 1 }); return move(n) }
    progress(0); stamps(0, 0); f.classList.remove('drag'); f.classList.add('home'); f.style.transform = ''
    setTimeout(() => { if (!drag.current && !flying.current) { setPeek(0); f.classList.remove('home') } }, 500)
  }

  // Sideways scrolling on a trackpad also moves one card at a time
  const moveRef = useRef(move)
  useEffect(() => { moveRef.current = move })
  useEffect(() => {
    let sum = 0, at = 0, locked = false
    const on = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      if (e.timeStamp - at > 160) { sum = 0; locked = false }
      at = e.timeStamp
      if (locked) return
      sum += e.deltaX
      if (Math.abs(sum) > 50) { locked = true; moveRef.current(sum > 0 ? 1 : -1) }
    }
    document.addEventListener('wheel', on, { passive: false })
    return () => document.removeEventListener('wheel', on)
  }, [])

  // Shows once per session that cards can be swiped, until it has been done twice
  useEffect(() => {
    if (calm() || (getState().meta.swiped ?? 0) >= 2 || session.items.length < 2) return
    const t = setTimeout(() => {
      const f = flip.current
      if (!f || flying.current || drag.current || f.closest('.on') || f.dataset.at !== '0') return
      setPeek(1); progress(0.7)
      const offsets = [0, 0.1, 0.3, 0.42, 0.52, 0.72, 0.84, 1]
      const play = (el: Element | null, frames: Keyframe[]) => { const a = el!.animate(frames.map((k, i) => ({ ...k, offset: offsets[i] })), { duration: 3400, easing: 'ease-in-out' }); hint.current.push(a); return a }
      play(f, [0, 0, 110, 110, 0, -110, -110, 0].map(x => ({ transform: `translateX(${x}px) rotate(${x / 22}deg)` }))).onfinish = endHint
      play(finger.current, [[0, 0], [0, 1], [120, 1], [120, 1], [0, 1], [-120, 1], [-120, 1], [0, 0]].map(([x, opacity]) => ({ transform: `translateX(${x}px) rotate(${x / 10}deg)`, opacity })))
      play(next.current, [0, 0, 1, 1, 0, 0, 0, 0].map(opacity => ({ opacity }))); play(prev.current, [0, 0, 0, 0, 0, 1, 1, 0].map(opacity => ({ opacity })))
    }, 650)
    return () => clearTimeout(t)
  }, [session, endHint])

  const foot = !word ? null : open
    ? <div className="rate"><Button kind="cor" icon="cross" onClick={() => rate('again')}>Again</Button><Button kind="yel" icon="flame" onClick={() => rate('hard')}>Hard</Button><Button kind="grn" icon="check" onClick={() => rate('easy')}>Easy</Button></div>
    : <Button kind="pri" big wide onClick={turn}>Show answer</Button>
  return <Shell session={session} done={at / queue.length} label={`${at + 1} / ${queue.length}`} foot={foot}>
    {!word ? <Removed onNext={() => move(1)} /> : <>
      <div className={`deck ${open ? 'on' : ''}`}>
        <div className="under" ref={under} aria-hidden="true" style={{ visibility: belowWord ? 'visible' : 'hidden' }}>{belowWord && <Front word={belowWord} side={below.side} />}</div>
        <div className="flip" ref={flip} data-at={at} role="button" tabIndex={0} aria-label="Flashcard, press to flip. Swipe right for next, left for previous" onPointerDown={down} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop} onClick={() => { if (!swiped.current) turn() }}>
          <span className="stamp nx" ref={next} aria-hidden="true">Next</span><span className="stamp pv" ref={prev} aria-hidden="true">Back</span>
          <div className="in"><Front word={word} side={item.side} hidden={open} /><Back word={word} side={item.side} hidden={!open} /></div>
        </div>
        <img className="finger" ref={finger} src={new URL('../icons/hand.webp', import.meta.url).href} alt="" />
      </div>
      <div className="act">
        <button type="button" className="ic turn" aria-label="Previous word" disabled={!at} onClick={() => move(-1)}><Glyph name="back" /></button>
        {(item.side === 'es' || open) && <SpeakButton word={word} />}<StarButton word={word} />
        <button type="button" className="ic turn" aria-label="Next word" onClick={() => move(1)}><Glyph name="next" /></button>
      </div>
      <div className="sr" aria-live="polite">{open ? word[other(item.side)] : word[item.side]}</div>
    </>}
  </Shell>
}
