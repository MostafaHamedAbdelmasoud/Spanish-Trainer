import type { AnswerCheck } from './types.ts'

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/
const LATIN = /[A-Za-z\u00C0-\u024F]/

export const clean = (s: unknown): string => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim()
/** Identity of a word: its Spanish text, ignoring capitals and extra spaces. */
export const keyOf = (s: string): string => clean(s).toLowerCase()

export function langOf(s: string): 'ar' | 'en' | 'mixed' {
  const ar = ARABIC.test(s), la = LATIN.test(s)
  return ar && la ? 'mixed' : ar ? 'ar' : 'en'
}

/** Letters only, for comparing typed answers. */
export const norm = (s: string): string => clean(s).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/['’‘`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Drops accents but keeps ñ, which is a different letter. */
export const bare = (s: string): string => norm(s).normalize('NFD').replace(/n\u0303/g, 'ñ').replace(/[\u0300-\u036f]/g, '').normalize('NFC')

const noParens = (s: string): string => s.replace(/\([^)]*\)/g, ' ')

/** Splits "a / b, c - d" into its parts, leaving anything in brackets alone. */
export function split(s: string): string[] {
  const out: string[] = []
  let depth = 0, cur = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '(') depth++
    else if (c === ')') depth = Math.max(0, depth - 1)
    const a = s[i - 1] ?? ' ', b = s[i + 1] ?? ' '
    const dash = /[-–—]/.test(c) && (/\s/.test(a) || /\s/.test(b) || ARABIC.test(a) !== ARABIC.test(b))
    if (!depth && (/[/,،;؛]/.test(c) || dash)) { out.push(cur); cur = '' } else cur += c
  }
  out.push(cur)
  return out.map(clean).filter(Boolean)
}

/** "Crave-would like" is two meanings; "T-shirt" and "brother-in-law" are one. */
function looseHyphen(s: string): string[] {
  const p = noParens(s).split('-').map(clean)
  return p.length === 2 && p.every(x => x.length > 3) ? p : []
}

const add = (set: Set<string>, s: string): void => { const n = norm(s); if (n) set.add(n) }

/** Every normalised form of a meaning that counts as right. */
export function meaningForms(meaning: string): Set<string> {
  const set = new Set<string>()
  for (const p of [meaning, ...split(meaning), ...looseHyphen(meaning)]) {
    for (const v of [p, noParens(p)]) { add(set, v); add(set, v.trim().replace(/^(to|the|an?)\s+/i, '')) }
  }
  return set
}

/** abierto/a → abierto, abierta; el/la guía → el guía, la guía */
function genders(s: string): string[] {
  if (!/\S\/\S/.test(s)) return [s]
  const pick = (side: 0 | 1): string => s.replace(/([\p{L}]+)\/([\p{L}]+)/gu, (_, a: string, b: string) => {
    if (!side) return a
    if (b.length > 2 || a.length <= 3) return b
    return /[aeiouáéíóú]s?$/i.test(a) ? a.slice(0, -b.length) + b : a + b
  })
  return [pick(0), pick(1)]
}

export function spanishForms(es: string): Set<string> {
  const set = new Set<string>()
  add(set, es)
  const parts = [es, ...es.split(/\s+\/\s+|\s+[-–—]\s*|\s*[-–—]\s+/), ...looseHyphen(es)]
  for (const p of parts) for (const g of genders(p)) for (const v of [g, noParens(g)]) {
    add(set, v); add(set, v.trim().replace(/^(el|la|los|las|un|una)\s+/i, ''))
  }
  return set
}

/** What the Spanish voice should read. */
export const spoken = (es: string): string => [...new Set(genders(noParens(es)))].join(', ').replace(/\s+[-–—/]\s+/g, ', ')

export function checkAnswer(typed: string, answer: string, isSpanish: boolean): AnswerCheck {
  const forms = isSpanish ? spanishForms(answer) : meaningForms(answer)
  if (!norm(typed)) return { ok: false }
  if (forms.has(norm(typed))) return { ok: true }
  const b = bare(typed)
  return [...forms].some(f => bare(f) === b) ? { ok: true, accent: true } : { ok: false }
}

export function sameMeaning(a: string, b: string): boolean {
  const x = meaningForms(a)
  return [...meaningForms(b)].some(f => x.has(f))
}
