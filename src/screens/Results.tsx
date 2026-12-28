import { useEffect, useRef, useState } from 'react'
import { calm } from '../effects.ts'
import { Button, Icon, plural, SpeakButton, StarButton, Text } from '../ui.tsx'
import { getResult, go, start, topicPath } from '../lib/session.ts'
import { useStore } from '../lib/store.ts'

const COLOURS = ['#FF7A59', '#FFC845', '#0F766E', '#4FB9E8', '#7BD389']

export function Results() {
  const { words } = useStore()
  const [r] = useState(getResult)
  const [bits] = useState(() => Array.from({ length: 34 }, (_, i) => ({ background: COLOURS[i % 5], '--x': `${(Math.random() * 2 - 1) * 46}vw`, '--y': `${Math.random() * 70 - 28}vh`, '--r': `${Math.random() * 700 - 350}deg` })))
  const arc = useRef<SVGCircleElement>(null)
  useEffect(() => { if (!r) go('/'); else if (!calm()) arc.current?.animate([{ strokeDashoffset: 100 }, {}], { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' }) }, [r])
  if (!r) return null
  const n = Object.keys(r.ratings).length, missed = words.filter(w => r.ratings[w.id] === 'again')
  const good = Object.values(r.ratings).filter(v => v !== 'again').length, share = n ? good / n : 0, great = share >= 0.6
  const leave = () => go(r.config.topic === null ? '/' : topicPath(r.config.topic))
  return <div className="st res">
    <div className="cf" aria-hidden="true">{great && bits.map((style, i) => <i key={i} style={style} />)}</div>
    <div className="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" pathLength={100} />{(share > 0 || !n) && <circle ref={arc} cx="50" cy="50" r="45" pathLength={100} strokeDashoffset={n ? 100 - 100 * share : 0} />}</svg><Icon className="pop" name={great ? 'trophy' : 'star'} /></div>
    <h1>{!n ? 'All done!' : share === 1 ? 'Perfect round!' : great ? 'Great work!' : 'Good practice!'}</h1>
    <p style={{ fontSize: 20 }}>{n ? `You knew ${good} of ${plural(n)}.` : `You looked through ${plural(r.total)}.`}</p>
    <div className="row" style={{ justifyContent: 'center' }}>{missed.length > 0 && <Button kind="yel" big icon="target" onClick={() => start(r.config, missed.map(w => w.id))}>Practice my mistakes</Button>}<Button kind={missed.length ? undefined : 'pri'} big onClick={leave}>Done</Button></div>
    {missed.length > 0 && <div className="miss"><h2>Words to practise</h2><ul className="list">{missed.map(w => <li key={w.id}><b lang="es">{w.es}</b><Text word={w} side="meaning" /><div><SpeakButton word={w} /><StarButton word={w} /></div></li>)}</ul></div>}
  </div>
}
