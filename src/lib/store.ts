import { useSyncExternalStore } from 'react'
import { rate, touchStreak } from './study.ts'
import type { Meta, ProgressMap, Rating, Saved, Word } from './types.ts'

interface State extends Saved { ready: boolean; error: string | null }

const DB = 'palabritas', STORE = 'saved', KEYS: (keyof Saved)[] = ['words', 'progress', 'meta']
const blank = (): Saved => ({ words: [], progress: {}, meta: { theme: 'auto', streak: {} } })

let state: State = { ready: false, error: null, ...blank() }
let db: IDBDatabase | undefined
const listeners = new Set<() => void>()
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach(f => f()) }
export const getState = () => state
export const useStore = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f) } }, getState)

const conn = () => { if (!db) throw new Error('Storage is not available'); return db }

const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open(DB, 1)
  r.onupgradeneeded = () => r.result.createObjectStore(STORE)
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const readAll = () => new Promise<Partial<Saved>>((ok, no) => {
  const tx = conn().transaction(STORE), out: Partial<Saved> = {}
  for (const k of KEYS) { const r = tx.objectStore(STORE).get(k); r.onsuccess = () => { if (r.result !== undefined) out[k] = r.result } }
  tx.oncomplete = () => ok(out)
  tx.onerror = () => no(tx.error)
})
// Other open tabs reload after each save, so an old tab cannot overwrite newer words.
let channel: BroadcastChannel | undefined

/** All parts of a change are written together or not at all. */
function save(patch: Partial<Saved>) {
  return new Promise<void>((ok, no) => {
    const tx = conn().transaction(STORE, 'readwrite')
    for (const [k, v] of Object.entries(patch)) tx.objectStore(STORE).put(v, k)
    tx.oncomplete = () => { channel?.postMessage('saved'); ok() }
    tx.onerror = tx.onabort = () => no(tx.error)
  })
}
async function commit(patch: Partial<Saved>) {
  const before = state
  set(patch)
  try { await save(patch); if (state.error) set({ error: null }) } catch (e) {
    // Undo only what nothing newer has replaced
    const undo = Object.fromEntries(KEYS.filter(k => k in patch && state[k] === patch[k]).map(k => [k, before[k]]))
    set({ ...undo, error: 'This change could not be saved. Your browser storage may be full or turned off.' })
    throw e
  }
}
const quiet = (p: Promise<void>) => p.catch(() => {})

export async function load() {
  try {
    db ??= await open()
    if (!channel && typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(DB)
      channel.onmessage = async () => set(await readAll())
    }
    const saved = await readAll()
    set({ ...blank(), ...saved, ready: true })
  } catch {
    set({ ready: true, error: 'Your browser is blocking storage, so words cannot be saved. Private browsing is a common cause.' })
  }
}

/** Deletes a word and returns a way to bring it back with its progress. */
export async function deleteWord(id: string): Promise<() => Promise<void>> {
  const at = state.words.findIndex(w => w.id === id), word = state.words[at], progress = state.progress[id]
  await saveWords(state.words.filter(w => w.id !== id))
  return () => commit({ words: state.words.toSpliced(at, 0, word), ...(progress && { progress: { ...state.progress, [id]: progress } }) })
}

export async function saveWords(words: Word[]) {
  const ids = new Set(words.map(w => w.id))
  await commit({ words, progress: Object.fromEntries(Object.entries(state.progress).filter(([id]) => ids.has(id))) })
  navigator.storage?.persist?.().catch(() => {})
}

export function answer(id: string, rating: Rating) {
  const w = state.words.find(w => w.id === id)
  if (!w) return
  quiet(commit({
    progress: { ...state.progress, [id]: rate(state.progress[id], rating) },
    meta: { ...state.meta, streak: touchStreak(state.meta.streak) },
    ...(w.isNew && { words: state.words.map(x => x.id === id ? { ...x, isNew: false } : x) }),
  }))
}
export const toggleStar = (id: string) => quiet(commit({ progress: { ...state.progress, [id]: { ...state.progress[id], starred: !state.progress[id]?.starred } } }))
export const setMeta = (patch: Partial<Meta>) => quiet(commit({ meta: { ...state.meta, ...patch } }))

export const backup = () => JSON.stringify({ app: DB, version: 1, words: state.words, progress: state.progress, meta: state.meta })
export function parseBackup(text: string): Saved {
  const d = JSON.parse(text)
  if (d?.app === 'palabras') return fromPalabras(d)
  const ok = d?.app === DB && Array.isArray(d.words) && d.progress && typeof d.progress === 'object' &&
    d.words.every((w: Partial<Record<string, unknown>>) => ['id', 'es', 'meaning', 'topic'].every(k => typeof w?.[k] === 'string'))
  if (!ok) throw new Error('Not a backup')
  return { words: d.words, progress: d.progress, meta: { ...blank().meta, ...d.meta } }
}
/** Backups made by the first Palabras page keep each word's progress on the word itself. */
function fromPalabras(d: { words?: unknown; streak?: unknown; last?: unknown }): Saved {
  if (!Array.isArray(d.words) || !d.words.every(w => ['es', 'en', 'topic'].every(k => typeof w?.[k] === 'string'))) throw new Error('Not a backup')
  const progress: ProgressMap = {}
  const words = d.words.map((w, i): Word => {
    const id = `p${i}-${w.id ?? ''}`, level = Math.max(0, Math.min(5, Number(w.box) || 0)), due = Number(w.due) || 0
    if (due || w.star) progress[id] = { level, due, seen: due ? 1 : 0, starred: !!w.star, missed: !!w.hard }
    return { id, es: w.es, meaning: w.en, topic: w.topic, isNew: !!w.fresh }
  })
  const day = String(d.last ?? '').split('-').map(n => n.padStart(2, '0')).join('-')
  return { words, progress, meta: { ...blank().meta, streak: { day, count: Number(d.streak) || 0 } } }
}
export const restore = (data: Saved) => commit(data)
export const clearAll = () => commit({ ...blank(), meta: { ...blank().meta, theme: state.meta.theme } })
