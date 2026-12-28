import { clean, keyOf } from './text.ts'
import type { ColumnMap, Diff, Extracted, Sheet, Word, WordInput } from './types.ts'
import type { WorkBook } from 'xlsx'

type Xlsx = typeof import('xlsx')

const ES = /span|español|espanol|palabra|^word|^front|إسبان|اسبان/i
const MEANING = /english|meaning|translat|ingl[eé]s|significado|arabic|^back|answer|معنى|عربي/i
const TOPIC = /topic|category|tema|categor/i

/** Reads .numbers, .xlsx or .csv into [{ name, rows }]. Nothing leaves the device. */
export async function readFile(file: File): Promise<Sheet[]> {
  const XLSX = await import('xlsx')
  const buf = await file.arrayBuffer()
  const csv = /\.(csv|tsv|txt)$/i.test(file.name)
  const wb = csv ? XLSX.read(new TextDecoder().decode(buf), { type: 'string', raw: true }) : XLSX.read(buf)
  return toSheets(XLSX, wb, csv ? file.name.replace(/\.\w+$/, '') : null)
}

export function toSheets(XLSX: Xlsx, wb: WorkBook, onlyName: string | null = null): Sheet[] {
  const sheets: Sheet[] = wb.SheetNames.map(n => ({
    name: clean(onlyName ?? n),
    rows: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, raw: false, defval: '', blankrows: false }).map(r => r.map(clean)),
  })).filter(s => s.rows.some(r => r.some(Boolean)))
  // Numbers adds this page to its Excel exports; it holds no words.
  return sheets.length > 1 ? sheets.filter(s => s.name !== 'Export Summary') : sheets
}

export function detect(sheets: Sheet[]): ColumnMap {
  const head = sheets.find(s => s.rows[0]?.some(c => ES.test(c) || MEANING.test(c)))?.rows[0]
  const cols = Math.max(2, ...sheets.map(s => s.rows.reduce((n, r) => Math.max(n, r.findLastIndex(Boolean) + 1), 0)))
  if (!head) return { es: 0, meaning: 1, topic: -1, header: false, cols }
  const meaningAt = head.findIndex(c => MEANING.test(c))
  let es = head.findIndex((c, i) => i !== meaningAt && ES.test(c))
  if (es < 0) es = meaningAt === 0 ? 1 : 0
  const meaning = meaningAt >= 0 ? meaningAt : es === 0 ? 1 : 0
  return { es, meaning, topic: head.findIndex((c, i) => i !== es && i !== meaning && TOPIC.test(c)), header: true, cols }
}

export function extract(sheets: Sheet[], map: ColumnMap, excluded: ReadonlySet<number> = new Set()): Extracted {
  const { words, dupes, incomplete }: Extracted = { words: [], dupes: [], incomplete: [] }
  const seen = new Map<string, WordInput>()
  sheets.forEach((s, si) => {
    if (excluded.has(si)) return
    s.rows.slice(map.header ? 1 : 0).forEach(r => {
      const es = r[map.es] ?? '', meaning = r[map.meaning] ?? ''
      if (!es && !meaning) return
      const w: WordInput = { es, meaning, topic: (map.topic >= 0 && r[map.topic]) || s.name }
      if (!es || !meaning) { incomplete.push(w); return }
      const k = keyOf(es), kept = seen.get(k)
      if (kept) { dupes.push({ ...w, kept }); return }
      seen.set(k, w); words.push(w)
    })
  })
  return { words, dupes, incomplete }
}

/** Compares a file with the saved words. Nothing is changed here. */
export function diff(saved: Word[], incoming: WordInput[]): Diff {
  const byKey = new Map(saved.map(w => [keyOf(w.es), w]))
  const found = new Set<string>(), added: Diff['added'] = [], updated: Diff['updated'] = []
  let same = 0
  for (const w of incoming) {
    const old = byKey.get(keyOf(w.es))
    if (!old) { added.push(w); continue }
    found.add(old.id)
    if (old.meaning !== w.meaning || old.topic !== w.topic || old.es !== w.es) updated.push({ id: old.id, from: old, to: w })
    else same++
  }
  return { added, updated, same, missing: saved.filter(w => !found.has(w.id)) }
}

/** crypto.randomUUID only exists on https or localhost, and the app may be opened over home wifi. */
export const makeId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('')

/** Applies a diff. Ids never change, so progress stays attached to its word. */
export function merge(saved: Word[], d: Diff, removeIds: ReadonlySet<string> = new Set(), newId: () => string = makeId): Word[] {
  const changes = new Map(d.updated.map(u => [u.id, u.to]))
  const first = saved.length === 0
  return [
    ...saved.filter(w => !removeIds.has(w.id)).map(w => changes.has(w.id) ? { ...w, ...changes.get(w.id) } : w),
    ...d.added.map(w => ({ ...w, id: newId(), isNew: !first })),
  ]
}

export function groupTopics<T extends WordInput>(words: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const w of words) { const list = m.get(w.topic); if (list) list.push(w); else m.set(w.topic, [w]) }
  return m
}

export function toWorkbook(XLSX: Xlsx, words: WordInput[]): WorkBook {
  const wb = XLSX.utils.book_new(), used = new Set<string>()
  for (const [topic, list] of groupTopics(words)) {
    const base = topic.replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Topic'
    let name = base
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base.slice(0, 27)} ${i}`
    used.add(name.toLowerCase())
    const ws = XLSX.utils.aoa_to_sheet([['Word spanish', 'English'], ...list.map(w => [w.es, w.meaning])])
    ws['!cols'] = [{ wch: 32 }, { wch: 44 }]
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  return wb
}
