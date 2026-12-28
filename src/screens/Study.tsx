import { useEffect, useState, type ReactNode } from 'react'
import { getSession, go, topicPath, type Session } from '../lib/session.ts'
import { Bar, Button, Glyph } from '../ui.tsx'
import { Cards } from './Cards.tsx'
import { Quiz } from './Quiz.tsx'
import { Match } from './Match.tsx'

export function Study() {
  // Held for the life of the screen: finishing clears the session before the route changes
  const [s] = useState(getSession)
  useEffect(() => { if (!s) go('/') }, [s])
  if (!s) return null
  const View = s.config.mode === 'cards' ? Cards : s.config.mode === 'match' ? Match : Quiz
  return <View session={s} />
}

export function Shell({ session, done, label, children, foot }: { session: Session; done: number; label: string; children: ReactNode; foot: ReactNode }) {
  return <div className="st">
    <div className="sh"><button type="button" className="ic" aria-label="Stop studying" onClick={() => go(session.config.topic === null ? '/' : topicPath(session.config.topic))}><Glyph name="close" /></button><Bar value={done * 100} /><span>{label}</span></div>
    <div className="mid">{children}</div>
    <div className="foot">{foot}</div>
  </div>
}
export const Removed = ({ onNext }: { onNext: () => void }) => <div className="state"><h1>This word was removed</h1><Button kind="pri" onClick={onNext}>Next</Button></div>
