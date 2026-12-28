import { useDeferredValue, useRef, useState, type FormEvent } from 'react'
import { Button, Dialog, download, Icon, plural, SpeakButton, StarButton, Text } from '../ui.tsx'
import { backup, clearAll, deleteWord, getState, saveWords, useStore } from '../lib/store.ts'
import { groupTopics, makeId, toWorkbook } from '../lib/importer.ts'
import { bare, clean, keyOf } from '../lib/text.ts'
import { toast } from '../lib/toast.ts'
import { go } from '../lib/session.ts'
import type { Word } from '../lib/types.ts'

const PAGE = 80, STARRED = '*', NEW = '+'
const FAILED = 'This could not be saved. Your browser storage may be full or turned off.'

export function Words({ start, onAdd }: { start: string | null; onAdd: () => void }) {
  const { words, progress } = useStore()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState(start === null ? '' : `t:${start}`)
  const [shown, setShown] = useState(PAGE)
  const [edit, setEdit] = useState<Word | null>(null)
  const [exporting, setExporting] = useState(false)
  const query = bare(useDeferredValue(q)), topics = [...groupTopics(words).keys()]
  const list = words.filter(w => (!filter || (filter === STARRED ? progress[w.id]?.starred : `t:${w.topic}` === filter)) && (!query || bare(w.es).includes(query) || bare(w.meaning).includes(query)))
  return <>
    <div className="row"><h1>My words</h1><Button kind="pri" icon="plus" onClick={onAdd}>Add word</Button><Button disabled={!words.length} onClick={() => setExporting(true)}>Export</Button></div>
    <div className="tools"><input type="search" aria-label="Search words" placeholder="Search Spanish or meaning" dir="auto" value={q} onChange={e => { setQ(e.target.value); setShown(PAGE) }} />
      <select aria-label="Topic" value={filter} onChange={e => { setFilter(e.target.value); setShown(PAGE) }}><option value="">All topics</option><option value={STARRED}>★ Starred</option>{topics.map(t => <option key={t} value={`t:${t}`}>{t}</option>)}</select></div>
    {list.length ? <ul className="list">{list.slice(0, shown).map(w => <li key={w.id}><b lang="es">{w.es} {w.isNew && <span className="new">New</span>}</b><Text word={w} side="meaning" /><div><SpeakButton word={w} /><StarButton word={w} /><button type="button" className="ic" aria-label={`Edit ${w.es}`} onClick={() => setEdit(w)}><Icon name="pencil" /></button></div></li>)}</ul>
      : <p className="none">{words.length ? 'No words match. Try another search or topic.' : 'No words yet. Upload your list or add your first word.'}</p>}
    {list.length > shown && <p style={{ marginTop: 18, textAlign: 'center' }}><Button onClick={() => setShown(shown + 150)}>Show more ({list.length - shown} left)</Button></p>}
    {edit && <WordForm word={edit} onClose={() => setEdit(null)} />}
    {exporting && <Export onClose={() => setExporting(false)} />}
  </>
}

export function WordForm({ word, topic = null, onClose }: { word?: Word; topic?: string | null; onClose: () => void }) {
  const { words } = useStore()
  const topics = [...groupTopics(words).keys()]
  const [f, setF] = useState({ es: word?.es ?? '', meaning: word?.meaning ?? '' })
  const [choice, setChoice] = useState(word?.topic ?? topic ?? topics[0] ?? NEW)
  const [fresh, setFresh] = useState('')
  const [error, setError] = useState('')
  const first = useRef<HTMLInputElement>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const typed = clean(fresh), v = { es: clean(f.es), meaning: clean(f.meaning), topic: choice === NEW ? topics.find(t => keyOf(t) === keyOf(typed)) ?? typed : choice }
    if (!v.es) return setError('Write the Spanish word.')
    if (!v.meaning) return setError('Write the meaning.')
    if (!v.topic) return setError('Write a name for the new topic.')
    const all = getState().words, twin = all.find(w => w.id !== word?.id && keyOf(w.es) === keyOf(v.es))
    if (twin) return setError(`You already have “${twin.es}” in ${twin.topic}.`)
    try { await saveWords(word ? all.map(w => w.id === word.id ? { ...w, ...v } : w) : [...all, { ...v, id: makeId(), isNew: true }]) } catch { return setError(FAILED) }
    toast(word ? 'Saved.' : `Added “${v.es}” to ${v.topic}.`)
    if (word) return onClose()
    // Stay open so several words can be added in a row
    setF({ es: '', meaning: '' }); setChoice(v.topic); setFresh(''); setError(''); first.current?.focus()
  }
  const remove = async () => { try { const undo = await deleteWord(word!.id); onClose(); toast(`Deleted “${word!.es}”.`, () => { undo().catch(() => toast(FAILED)) }) } catch { setError(FAILED) } }
  return <Dialog title={word ? 'Edit word' : 'Add a word'} onClose={onClose}><form onSubmit={e => void submit(e)} noValidate>
    <label>Spanish<input ref={first} type="text" lang="es" autoComplete="off" autoCapitalize="none" value={f.es} onChange={e => setF({ ...f, es: e.target.value })} /></label>
    <label>Meaning<input type="text" dir="auto" autoComplete="off" value={f.meaning} onChange={e => setF({ ...f, meaning: e.target.value })} /></label>
    <label>Topic<select style={{ marginTop: 4 }} value={choice} onChange={e => setChoice(e.target.value)}>{topics.map(t => <option key={t}>{t}</option>)}<option value={NEW}>+ New topic…</option></select></label>
    {choice === NEW && <label>New topic name<input type="text" autoComplete="off" maxLength={60} placeholder="For example: Music" value={fresh} onChange={e => setFresh(e.target.value)} /></label>}
    {error && <p role="alert" style={{ color: 'var(--noE)' }}>{error}</p>}
    <div className="row"><Button type="submit" kind="pri">{word ? 'Save' : 'Add word'}</Button><Button onClick={onClose}>{word ? 'Cancel' : 'Close'}</Button>{word && <Button kind="cor" style={{ marginInlineStart: 'auto' }} onClick={() => void remove()}>Delete</Button>}</div>
  </form></Dialog>
}

function Export({ onClose }: { onClose: () => void }) {
  const { words } = useStore()
  const [clearing, setClearing] = useState(false)
  const excel = async () => { const X = await import('xlsx'); download('my-spanish-words.xlsx', X.write(toWorkbook(X, words), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); onClose() }
  if (clearing) return <Dialog key="clear" title="Delete everything?" onClose={onClose}><p>This removes {plural(words.length)}, your stars and your progress from this browser. It cannot be undone.</p>
    <div className="row"><Button onClick={onClose}>Cancel</Button><Button kind="cor" onClick={() => { clearAll().then(() => { onClose(); go('/'); toast('Everything was deleted.') }, () => toast(FAILED)) }}>Delete everything</Button></div></Dialog>
  return <Dialog key="export" title="Export" onClose={onClose}><p>Excel gives you the word list, one sheet per topic. A backup also keeps your progress: upload it on another device to continue there.</p>
    <div className="row"><Button kind="pri" onClick={() => void excel()}>Excel file</Button><Button onClick={() => { download('palabras-backup.json', backup(), 'application/json'); onClose() }}>Backup with progress</Button><Button onClick={onClose}>Close</Button></div>
    <details><summary>Start over</summary><p style={{ margin: '8px 0 12px' }}>Save a backup first if you may want your words again.</p><Button onClick={() => setClearing(true)}>Delete all my words</Button></details></Dialog>
}
