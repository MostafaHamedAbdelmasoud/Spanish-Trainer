import { checkAnswer, langOf, sameMeaning, keyOf } from './text.ts'
import type { AnswerCheck, Filter, Progress, ProgressMap, Rating, Side, Streak, Word } from './types.ts'

const DAY = 86400000
/** Days until a word returns, by level. */
const GAPS = [0, 1, 3, 7, 14, 30]
export const MAX_LEVEL = 5

export const dayKey = (t = Date.now()): string => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const yesterday = (now: number): string => { const d = new Date(now); d.setDate(d.getDate() - 1); return dayKey(+d) }

export function rate(p: Progress = {}, rating: Rating, now = Date.now()): Progress {
  const level = p.level ?? 0
  const ready = !p.due || p.due <= now
  // Repeating a word on the same day is good practice, but it only climbs once it is due again.
  const next = rating === 'again' ? Math.max(0, level - 1) : rating === 'hard' ? Math.max(1, level) : ready ? Math.min(MAX_LEVEL, level + 1) : level
  // Hard words return tomorrow, so the next session today brings different ones
  const due = rating !== 'easy' ? now + DAY : ready ? now + GAPS[next] * DAY : p.due
  return { ...p, level: next, due, seen: (p.seen ?? 0) + 1, missed: rating !== 'easy' }
}

export function touchStreak(s: Streak = {}, now = Date.now()): Streak {
  const today = dayKey(now)
  if (s.day === today) return s
  return { day: today, count: s.day === yesterday(now) ? (s.count ?? 0) + 1 : 1 }
}
export const streakNow = (s: Streak = {}, now = Date.now()): number => s.day === dayKey(now) || s.day === yesterday(now) ? s.count ?? 0 : 0

/** A word counts as learned from this level on. */
const LEARNED = 3
export const learned = (words: Word[], progress: ProgressMap): number => words.filter(w => (progress[w.id]?.level ?? 0) >= LEARNED).length
export const mastery = (words: Word[], progress: ProgressMap): number => words.length ? Math.ceil(words.reduce((n, w) => n + Math.min(progress[w.id]?.level ?? 0, LEARNED), 0) / (words.length * LEARNED) * 100) : 0

export function shuffle<T>(list: readonly T[], rnd: () => number = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

export const inFilter = (w: Word, progress: ProgressMap, filter: Filter): boolean => {
  const p = progress[w.id]
  return filter === 'new' ? !!w.isNew || !p?.seen : filter === 'starred' ? !!p?.starred : filter === 'missed' ? !!p?.missed : true
}

/** Words due for review first, then unseen ones, then the rest by how soon they are due. */
export function pickWords(words: Word[], progress: ProgressMap, count: number | 'all', now = Date.now()): Word[] {
  const group = (w: Word) => { const p = progress[w.id]; return !p?.seen ? 1 : (p.due ?? 0) <= now ? 0 : 2 }
  const sorted = shuffle(words).sort((a, b) => group(a) - group(b) || (progress[a.id]?.due ?? 0) - (progress[b.id]?.due ?? 0))
  return shuffle(count === 'all' ? sorted : sorted.slice(0, count))
}

/** Four options, never two with the same meaning, all in the answer's language where possible. */
export function makeOptions(word: Word, dir: Side, all: Word[], size = 4): Word[] {
  const picked = [word]
  const lang = langOf(word.meaning)
  const near = (w: Word) => (w.topic === word.topic ? 0 : 1) + (dir === 'es' && langOf(w.meaning) !== lang ? 2 : 0)
  for (const w of shuffle(all).sort((a, b) => near(a) - near(b))) {
    if (picked.length === size) break
    if (picked.some(p => p.id === w.id || keyOf(p.es) === keyOf(w.es) || sameMeaning(p.meaning, w.meaning))) continue
    picked.push(w)
  }
  return shuffle(picked)
}

/** Groups of up to five pairs in which every meaning is different. */
export function matchGroups(words: Word[], size = 5): Word[][] {
  const groups: Word[][] = []
  for (const w of words) {
    const g = groups.find(g => g.length < size && !g.some(x => sameMeaning(x.meaning, w.meaning)))
    if (g) g.push(w); else groups.push([w])
  }
  return groups
}

export function checkTyped(typed: string, word: Word, dir: Side, all: Word[]): AnswerCheck {
  const r = checkAnswer(typed, dir === 'es' ? word.meaning : word.es, dir !== 'es')
  if (r.ok || dir === 'es') return r
  // Another of your words with the very same meaning is also right.
  const other = all.find(w => w.id !== word.id && keyOf(w.meaning) === keyOf(word.meaning) && checkAnswer(typed, w.es, true).ok)
  return other ? { ok: true, other: other.es } : r
}
