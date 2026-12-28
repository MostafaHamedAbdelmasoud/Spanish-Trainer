import { useEffect, useRef, useState } from 'react'
import { enter } from '../effects.ts'
import { Text } from '../ui.tsx'
import { answer, getState } from '../lib/store.ts'
import { finish, type Session } from '../lib/session.ts'
import { matchGroups, shuffle } from '../lib/study.ts'
import type { Rating, Side, Word } from '../lib/types.ts'
import { Shell } from './Study.tsx'

export function Match({ session }: { session: Session }) {
  const [groups] = useState(() => { const by = new Map(getState().words.map(w => [w.id, w])); return matchGroups(session.items.map(i => by.get(i.id)).filter((w): w is Word => !!w)).map(g => ({ left: shuffle(g), right: shuffle(g) })) })
  const [at, setAt] = useState(0)
  const [sel, setSel] = useState<{ side: Side; id: string } | null>(null)
  const [wrong, setWrong] = useState<string[]>([])
  const [ratings, setRatings] = useState<Record<string, Rating>>({})
  const [paired, setPaired] = useState<string[]>([])
  useEffect(() => { enter(document.querySelector('.mid'), 22, 0) }, [at])
  const { left, right } = groups[at], total = session.items.length, complete = left.every(w => paired.includes(w.id)), last = at + 1 === groups.length

  const advance = useRef(() => {})
  useEffect(() => { advance.current = () => { if (last) finish(ratings); else { setAt(at + 1); setWrong([]) } } })
  useEffect(() => { if (!complete) return; const t = setTimeout(() => advance.current(), 800); return () => clearTimeout(t) }, [complete, at])

  const tap = (side: Side, id: string) => {
    setWrong([])
    if (!sel || sel.side === side) return setSel({ side, id })
    setSel(null)
    if (sel.id === id) { if (!ratings[id]) { answer(id, 'easy'); setRatings({ ...ratings, [id]: 'easy' }) } setPaired([...paired, id]); return }
    // The Spanish word is the one being tested
    const es = side === 'es' ? id : sel.id
    setWrong([sel.side + sel.id, side + id])
    if (ratings[es] !== 'again') { answer(es, 'again'); setRatings({ ...ratings, [es]: 'again' }) }
  }
  const tile = (w: Word, side: Side) => { const ok = paired.includes(w.id), on = sel?.side === side && sel.id === w.id
    return <button key={side + w.id} type="button" data-side={side} className={`tile ${ok ? 'y pop' : wrong.includes(side + w.id) ? 'n' : on ? 's' : ''}`} aria-pressed={on} disabled={ok} onClick={() => tap(side, w.id)}><Text word={w} side={side} /></button> }
  return <Shell session={session} done={paired.length / total} label={`${paired.length} / ${total}`}
    foot={null}>
    <h2 style={{ textAlign: 'center' }}>Tap a word, then its meaning</h2>
    <div className="ans">{left.flatMap((w, i) => [tile(w, 'es'), tile(right[i], 'meaning')])}</div>
    <div className="sr" role="status">{wrong.length > 0 && 'Not a pair'}</div>
  </Shell>
}
