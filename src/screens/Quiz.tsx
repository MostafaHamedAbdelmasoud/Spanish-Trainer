import { useEffect, useMemo, useRef, useState } from 'react'
import { enter } from '../effects.ts'
import { BigWord, Button, Icon, other, SpeakButton, Text, topicStyle, useKeys } from '../ui.tsx'
import { answer, getState, useStore } from '../lib/store.ts'
import { finish, type Session } from '../lib/session.ts'
import { checkTyped, makeOptions } from '../lib/study.ts'
import type { AnswerCheck, Rating } from '../lib/types.ts'
import { Removed, Shell } from './Study.tsx'

type Done = AnswerCheck & { picked?: string }

export function Quiz({ session }: { session: Session }) {
  const { words } = useStore()
  const { items, config } = session
  const [at, setAt] = useState(0)
  const [ratings, setRatings] = useState<Record<string, Rating>>({})
  const [done, setDone] = useState<Done | null>(null)
  const [typed, setTyped] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const { id, side } = items[at], to = other(side), typing = config.mode === 'type'
  const word = words.find(w => w.id === id)
  // Fixed per question, so saving progress never reorders the options
  const options = useMemo(() => { const { words: all } = getState(), w = all.find(w => w.id === id); return w && !typing ? makeOptions(w, side, all) : [] }, [id, side, typing])
  useEffect(() => { enter(document.querySelector('.mid'), 22, 0) }, [at])

  const next = () => { if (at + 1 >= items.length) return finish(ratings); setAt(at + 1); setDone(null); setTyped('') }
  // A right answer moves on by itself, with longer to read a note. A wrong one waits.
  const advance = useRef(next)
  useEffect(() => { advance.current = next })
  useEffect(() => {
    if (!done?.ok) return
    const t = setTimeout(() => advance.current(), done.accent || done.other ? 2000 : 800)
    return () => clearTimeout(t)
  }, [done])
  const settle = (r: Done) => { if (done) return; const rating: Rating = r.ok ? 'easy' : 'again'; answer(id, rating); setRatings({ ...ratings, [id]: rating }); setDone(r) }
  const pick = (oid: string) => settle({ ok: oid === id, picked: oid })
  const insert = (c: string) => {
    const el = input.current!, a = el.selectionStart ?? typed.length, b = el.selectionEnd ?? a
    setTyped(typed.slice(0, a) + c + typed.slice(b))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + 1, a + 1) })
  }
  useKeys(k => { const o = options[Number(k) - 1]; if (o && !done) pick(o.id); else if (done && k === 'Enter') next() })
  if (!word) return <Removed onNext={next} />

  const check = () => { if (done) next(); else if (typed.trim()) settle(checkTyped(typed, word, side, words)); else input.current?.focus() }
  const foot = done ? <div className={`fb ${done.ok ? 'pop' : 'n'}`}><Icon name={done.ok ? 'check' : 'cross'} /><div role="status"><b>{done.accent ? 'Right, but watch the accent' : done.other ? 'Right, that works too' : done.ok ? 'Correct!' : 'Not this time'}</b><span><span lang="es">{word.es}</span> = <bdi>{word.meaning}</bdi></span></div>
    {!done.ok && <Button kind="pri" big autoFocus onClick={next}>{at + 1 < items.length ? 'Next' : 'See results'}</Button>}</div>
    : !typing ? <span /> : <div className="pair"><Button onClick={() => settle({ ok: false })}>I don’t know</Button><Button key="check" kind="pri" big wide onClick={check}>Check</Button></div>
  return <Shell session={session} done={at / items.length} label={`${at + 1} / ${items.length}`} foot={foot}>
    <div className="q" style={topicStyle(word.topic)}><p>{side === 'es' ? 'What does this mean?' : 'How do you say this in Spanish?'}</p><BigWord word={word} side={side} />{(side === 'es' || done) && <SpeakButton word={word} />}</div>
    {typing ? <form className="typing" onSubmit={e => { e.preventDefault(); check() }}>
      <input key={at} id="ty" ref={input} type="text" className={done ? (done.ok ? 'y' : 'n') : ''} autoFocus value={typed} readOnly={!!done} onChange={e => setTyped(e.target.value)} aria-label="Your answer" placeholder={to === 'es' ? 'Type it in Spanish' : 'Type the meaning'} lang={to === 'es' ? 'es' : undefined} dir="auto" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      {to === 'es' && !done && <div className="ac" role="group" aria-label="Spanish letters">{[...'áéíóúüñ¿¡'].map(c => <Button key={c} onMouseDown={e => e.preventDefault() /* keeps the phone keyboard open */} onClick={() => insert(c)}>{c}</Button>)}</div>}
    </form> : <div className={`ans mc ${done ? 'lock' : ''}`}>{options.map((o, i) => {
      const right = done && o.id === id, wrong = done && !right && o.id === done.picked
      return <button key={o.id} type="button" className={`tile ${right ? (done.ok ? 'y pop' : 'y') : wrong ? 'n' : ''}`} disabled={!!done} onClick={() => pick(o.id)}><kbd>{i + 1}</kbd><Text word={o} side={to} />{right && <Icon name="check" alt="Correct" />}{wrong && <Icon name="cross" alt="Your answer" />}</button> })}</div>}
  </Shell>
}
