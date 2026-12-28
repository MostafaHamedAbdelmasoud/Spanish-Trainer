import test from 'node:test'
import assert from 'node:assert/strict'
import type { ProgressMap, Word } from '../src/lib/types.ts'
import * as XLSX from 'xlsx'
import { checkAnswer, langOf, split, sameMeaning } from '../src/lib/text.ts'
import { detect, diff, extract, merge, toSheets, toWorkbook, readFile } from '../src/lib/importer.ts'
import { makeOptions, matchGroups, pickWords, rate, streakNow, touchStreak, checkTyped } from '../src/lib/study.ts'

const es = (t: string, a: string) => checkAnswer(t, a, true), me = (t: string, a: string) => checkAnswer(t, a, false)

test('Spanish answers', () => {
  for (const [t, a] of [['abierto', 'abierto/a'], ['ABIERTA ', 'abierto/a'], ['abierto/a', 'abierto/a'], ['varias', 'varios/as'], ['mismo', 'Misma/o'], ['nieta', 'Nieto/nieta'],
    ['la guía turística', 'el/la guía turístico/a'], ['mal comunicado', 'Bien/mal comunicado'], ['enviar', 'Mandar - enviar'], ['montar', 'montar (una empresa)'],
    ['el seso', 'el cerebro / el seso'], ['abdomen', 'el abdomen'], ['¿Qué hora tienes?', 'qué hora tienes?'], ['llevar sin', 'llevar... sin'], ['misericordia', 'piedad-misericordia']]) assert.deepEqual(es(t, a), { ok: true }, `${t} / ${a}`)
  assert.deepEqual(es('alegria', 'Alegría'), { ok: true, accent: true })
  assert.equal(es('ano', 'año').ok, false)
  assert.equal(es('la abdomen', 'el abdomen').ok, false)
  assert.equal(es('', 'año').ok, false)
})
test('meanings', () => {
  for (const [t, a] of [['bully', 'harass - bully'], ['fix', 'Arrange- fix'], ['would like', 'Crave-would like'], ['flirt', 'Flirt -'], ['outgoing', 'open, outgoing'], ['يخاطر', 'To take the risk - يخاطر'],
    ['wander', 'Wander-يجوب أو يقطع مسافة'], ['get up', 'Get up (not wake up)'], ['brush', 'brush (teeth/hair)'], ['move', 'to move (house)'], ['absent-minded', 'absent-minded, scatterbrained'], ['الاذن', 'Ear / الأذن']]) assert.equal(me(t, a).ok, true, `${t} / ${a}`)
  assert.equal(me('hair', 'brush (teeth/hair)').ok, false)
  assert.deepEqual(split('brush (teeth/hair)'), ['brush (teeth/hair)'])
  assert.equal(sameMeaning('Give / grant', 'to give'), true)
  assert.deepEqual(['كارثي', 'Ear / الأذن', 'Tree'].map(langOf), ['ar', 'mixed', 'en'])
})
test('merge keeps progress and never resets', () => {
  let n = 0; const id = () => 'i' + n++
  const a = merge([], diff([], [{ es: 'Arbol', meaning: 'Tree', topic: 'N' }, { es: 'sol', meaning: 'sun', topic: 'N' }, { es: 'mar', meaning: 'sea', topic: 'N' }]), undefined, id)
  assert.ok(a.every(w => !w.isNew))
  const d = diff(a, [{ es: ' arbol'.trim(), meaning: 'Tree', topic: 'N' }, { es: 'sol', meaning: 'the sun', topic: 'Sky' }, { es: 'luna', meaning: 'moon', topic: 'Sky' }])
  assert.deepEqual([d.added.length, d.updated.length, d.missing.map(w => w.es)], [1, 2, ['mar']])
  const b = merge(a, d, new Set(), id)
  assert.equal(b.length, 4)
  assert.equal(b.find(w => w.es === 'sol')?.id, a[1].id)
  assert.deepEqual(b.filter(w => w.isNew).map(w => w.es), ['luna'])
  assert.equal(merge(a, d, new Set([a[2].id]), id).some(w => w.es === 'mar'), false)
})
test('columns, headers, duplicates, blank rows', () => {
  const s = [{ name: 'T', rows: [['English', 'Topic', 'Spanish'], ['sun', 'Sky', 'sol'], ['', '', ''], ['star', '', 'sol'], ['x', '', '']] }]
  const m = detect(s); assert.deepEqual([m.es, m.meaning, m.topic, m.header], [2, 0, 1, true])
  const x = extract(s, m); assert.deepEqual([x.words.length, x.dupes.length, x.incomplete.length, x.words[0].topic], [1, 1, 1, 'Sky'])
  assert.equal(detect([{ name: 'T', rows: [['sol', 'sun']] }]).header, false)
})
test('csv keeps accents and dates as written', async () => {
  const s = await readFile(new File(['Spanish,English\naño,"year, عام"\nmedio,1/2\n'], 'Mis palabras.csv'))
  assert.ok(s[0]); assert.equal(s[0].name, 'Mis palabras')
  assert.deepEqual(s[0].rows.slice(1), [['año', 'year, عام'], ['medio', '1/2']])
})
test('export and re-import is unchanged', () => {
  const words = [{ id: '1', es: 'año', meaning: 'عام / year', topic: 'Time & Days' }, { id: '2', es: '=raro', meaning: 'odd', topic: 'Ideas' }]
  const s = toSheets(XLSX, XLSX.read(XLSX.write(toWorkbook(XLSX, words), { type: 'array', bookType: 'xlsx' })))
  const d = diff(words, extract(s, detect(s)).words)
  assert.deepEqual([d.same, d.added.length, d.updated.length, d.missing.length], [2, 0, 0, 0])
})
test('options are unique and share a language', () => {
  const W: Word[] = [['a', 'كلب'], ['b', 'قطة'], ['c', 'بيت'], ['d', 'شجرة'], ['e', 'dog'], ['f', 'كلب']].map(([es, meaning]) => ({ id: es, es, meaning, topic: 'T' }))
  for (let i = 0; i < 30; i++) { const o = makeOptions(W[0], 'es', W); assert.equal(o.length, 4); assert.ok(o.every(w => langOf(w.meaning) === 'ar')); assert.ok(!o.some(w => w.id === 'f')) }
  assert.ok(matchGroups(W).every(g => new Set(g.map(w => w.meaning)).size === g.length))
  assert.equal(checkTyped('f', W[0], 'meaning', W).other, 'f')
})
test('scheduling and streak', () => {
  const now = Date.UTC(2026, 5, 10, 12), DAY = 864e5
  const easy = rate(undefined, 'easy', now); assert.deepEqual([easy.level, easy.due], [1, now + DAY])
  assert.equal(rate(easy, 'easy', now + 1).level, 1)
  assert.equal(rate(easy, 'easy', now + DAY).level, 2)
  assert.equal(rate({ level: 3, due: now + DAY }, 'again', now).due, now + DAY)
  const W: Word[] = ['new', 'later', 'due'].map(id => ({ id, es: id, meaning: id, topic: 'T' })); const P: ProgressMap = { later: { seen: 1, due: now + DAY }, due: { seen: 1, due: now - 1 } }
  assert.deepEqual(pickWords(W, P, 1, now).map(w => w.id), ['due'])
  const s = touchStreak(touchStreak({}, now), now + DAY); assert.equal(s.count, 2)
  assert.equal(streakNow(s, now + 3 * DAY), 0); assert.equal(touchStreak(s, now + 3 * DAY).count, 1)
})

test('a backup from the first Palabras page keeps its progress', async () => {
  const { parseBackup } = await import('../src/lib/store.ts')
  const b = parseBackup(JSON.stringify({ app: 'palabras', words: [{ id: 'a', es: 'sol', en: 'sun', topic: 'N', box: 3, due: 99, star: true, hard: false, fresh: false }], streak: 4, last: '2026-1-5' }))
  assert.equal(b.words[0].meaning, 'sun')
  assert.deepEqual(b.progress[b.words[0].id], { level: 3, due: 99, seen: 1, starred: true, missed: false })
  assert.deepEqual(b.meta.streak, { day: '2026-01-05', count: 4 })
  assert.throws(() => parseBackup('{"app":"palabras","words":[{"es":1}]}'))
})

test('sessions never repeat a word, and the next one brings different words', () => {
  const now = Date.now(), words: Word[] = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, es: `w${i}`, meaning: `m${i}`, topic: 'T' }))
  const progress: ProgressMap = {}, seen: string[] = []
  for (let session = 0; session < 3; session++) for (const w of pickWords(words, progress, 10, now)) { seen.push(w.id); progress[w.id] = rate(progress[w.id], 'again', now) }
  assert.equal(new Set(seen).size, 30)
})
