import { getState, setMeta } from './store.ts'
import { hideToast, toast } from './toast.ts'
import { inFilter, pickWords } from './study.ts'
import type { Rating, SessionConfig, Side, Word } from './types.ts'

export interface Item { id: string; side: Side }
export interface Session { key: number; config: SessionConfig; items: Item[] }
export interface Result { config: SessionConfig; ratings: Record<string, Rating>; total: number }

let session: Session | null = null
let result: Result | null = null
export const getSession = () => session
export const getResult = () => result
export const go = (path: string) => { location.hash = path }
export const topicPath = (t: string | null) => t === null ? '/all' : `/topic/${encodeURIComponent(t)}`

export const wordsPath = (t: string | null) => t === null ? '/words' : `/words/${encodeURIComponent(t)}`

export const wordsFor = (topic: string | null): Word[] => getState().words.filter(w => topic === null || w.topic === topic)

/** Starts a session, from a topic's words or from an exact list such as past mistakes. */
export function start(config: SessionConfig, ids?: string[]) {
  const { words, progress } = getState()
  const only = ids && new Set(ids)
  const pool = only ? words.filter(w => only.has(w.id)) : wordsFor(config.topic).filter(w => inFilter(w, progress, config.filter))
  if (!pool.length) return toast('No words match that choice here. Try “All” under Which words.')
  const picked = pickWords(pool, progress, only ? 'all' : config.count)
  session = { key: Date.now(), config, items: picked.map(w => ({ id: w.id, side: config.dir === 'mixed' ? (Math.random() < 0.5 ? 'es' : 'meaning') : config.dir })) }
  if (!only) setMeta({ last: config })
  hideToast()
  go('/study')
}
export function finish(ratings: Record<string, Rating>) {
  if (!session) return
  result = { config: session.config, ratings, total: new Set(session.items.map(i => i.id)).size }
  session = null
  location.replace('#/results')
}
export const defaults: SessionConfig = { mode: 'cards', topic: null, count: 10, dir: 'es', filter: 'all' }

/** Starts the words added by the latest upload or by hand. */
export function startNew() {
  const { words, progress } = getState()
  start(defaults, pickWords(words.filter(w => w.isNew), progress, 20).map(w => w.id))
}
