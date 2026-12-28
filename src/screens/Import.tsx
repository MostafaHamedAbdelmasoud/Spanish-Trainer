import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Button, Icon, Pair, pickFile, plural } from '../ui.tsx'
import { parseBackup, restore, saveWords, useStore } from '../lib/store.ts'
import { detect, diff, extract, groupTopics, merge, readFile } from '../lib/importer.ts'
import { go } from '../lib/session.ts'
import { toast } from '../lib/toast.ts'
import type { ColumnMap, Saved, Sheet, WordInput } from '../lib/types.ts'

const LIMIT = 200
const toggle = <T,>(s: ReadonlySet<T>, v: T) => { const n = new Set(s); if (!n.delete(v)) n.add(v); return n }
const Items = ({ words, children }: { words: WordInput[]; children?: (w: WordInput) => ReactNode }) => <ul>{words.slice(0, LIMIT).map((w, i) => <li key={i}><Pair word={{ es: w.es || '(no Spanish)', meaning: w.meaning || '(no meaning)' }} />{children?.(w)}</li>)}{words.length > LIMIT && <li>and {words.length - LIMIT} more</li>}</ul>
const State = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) => <div className="state" role="status"><Icon name={icon} /><h1>{title}</h1>{children}</div>

export function Import({ file }: { file: File | null }) {
  const { words: saved } = useStore()
  const [sheets, setSheets] = useState<Sheet[] | null>(null)
  const [saveFile, setSaveFile] = useState<Saved | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [map, setMap] = useState<ColumnMap | null>(null)
  const [off, setOff] = useState<ReadonlySet<number>>(new Set())
  const [remove, setRemove] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    if (!file) return
    let live = true
    const json = /\.json$/i.test(file.name)
    const read = async () => {
      try {
        if (json) { const b = parseBackup(await file.text()); if (live) setSaveFile(b); return }
        const found = await readFile(file)
        if (!live) return
        if (!found.length) return setError('No words found. Put Spanish in the first column and the meaning in the second.')
        setMap(detect(found)); setSheets(found)
      } catch { if (live) setError(json ? 'This is not a Palabras backup file.' : 'Use a .numbers, .xlsx or .csv file without a password.') }
    }
    // Let "Reading your file" paint before the work starts
    const t = setTimeout(() => void read(), 60)
    return () => { live = false; clearTimeout(t) }
  }, [file])

  const found = useMemo(() => sheets && map ? extract(sheets, map, off) : null, [sheets, map, off])
  const d = useMemo(() => found && diff(saved, found.words), [found, saved])
  const save = async (work: Promise<void>, text: string) => { setSaving(true); try { await work; go('/'); toast(text) } catch { setSaving(false); toast('This could not be saved. Your browser storage may be full or turned off.') } }

  if (!file) return <State icon="upload" title={saved.length ? 'Update my words' : 'Upload my words'}><p>Works with Numbers, Excel and CSV. The file never leaves this device.</p><Button kind="yel" big onClick={pickFile}>Choose a file</Button></State>
  if (error) return <State icon="cross" title="That file didn’t open"><p>{error} Your saved words have not changed.</p><div className="row"><Button kind="pri" onClick={pickFile}>Choose another file</Button><Button onClick={() => go('/')}>Close</Button></div></State>
  if (saveFile) return <State icon="upload" title="Restore this backup?"><p>It holds {plural(saveFile.words.length)} with their progress and replaces the {plural(saved.length)} saved here now.</p><div className="row"><Button kind="pri" disabled={saving} onClick={() => void save(restore(saveFile), 'Backup restored.')}>Restore backup</Button><Button onClick={() => go('/')}>Cancel</Button></div></State>
  if (!sheets || !map || !found || !d) return <State icon="upload" title="Reading your file…" />

  const first = !saved.length, nothing = !d.added.length && !d.updated.length && !remove.size, clash = map.es === map.meaning
  const topics = [...groupTopics(found.words)]
  const confirm = () => void save(saveWords(merge(saved, d, remove)), first ? `${plural(d.added.length)} saved in this browser.` : 'Your words are up to date.')
  const colName = (i: number) => { const h = map.header && sheets.find(s => s.rows[0]?.[i])?.rows[0][i]; return `Column ${String.fromCharCode(65 + i % 26)}${h ? ` (${h})` : ''}` }
  const pick = (label: string, key: 'es' | 'meaning' | 'topic') => <label>{label}<select value={map[key]} onChange={e => setMap({ ...map, [key]: Number(e.target.value) })}>{key === 'topic' && <option value={-1}>Sheet name</option>}{Array.from({ length: map.cols }, (_, i) => <option key={i} value={i}>{colName(i)}</option>)}</select></label>
  return <div className="check">
    <div className="row"><h1>{first ? `${plural(found.words.length)} in ${plural(topics.length, 'topic')}` : nothing && !d.missing.length ? 'You’re already up to date' : 'Here’s what changed'}</h1><Button icon="upload" onClick={pickFile}>Another file</Button></div>
    {!first && <div className="nums"><div><b>{d.added.length}</b>new</div><div><b>{d.updated.length}</b>updated</div><div><b>{d.missing.length}</b>not in file</div><div><b>{d.same}</b>the same</div></div>}
    {clash && <p className="alert" role="alert"><Icon name="cross" />Spanish and meaning are set to the same column.</p>}
    {first && <details open><summary>Topics</summary><ul>{topics.map(([t, list]) => <li key={t}>{t}: {list.length}</li>)}</ul></details>}
    {!first && d.added.length > 0 && <details open><summary>New words</summary><Items words={d.added} /></details>}
    {d.updated.length > 0 && <details open={d.updated.length < 12}><summary>Updated words</summary><ul>{d.updated.slice(0, LIMIT).map(u => <li key={u.id}><b lang="es">{u.to.es}</b>{u.from.meaning !== u.to.meaning && <>: <bdi>{u.from.meaning}</bdi> → <bdi>{u.to.meaning}</bdi></>}{u.from.topic !== u.to.topic && ` (${u.from.topic} → ${u.to.topic})`}</li>)}{d.updated.length > LIMIT && <li>and {d.updated.length - LIMIT} more</li>}</ul></details>}
    {d.missing.length > 0 && <details open={d.missing.length < 12}><summary>Not in this file</summary><p style={{ margin: '6px 0' }}>These stay in the app unless you tick them for removal.</p>
      <ul>{d.missing.length > 1 && <li><label className="ck"><input type="checkbox" checked={d.missing.every(w => remove.has(w.id))} onChange={e => setRemove(new Set(e.target.checked ? d.missing.map(w => w.id) : []))} />Remove all {d.missing.length}</label></li>}{d.missing.map(w => <li key={w.id}><label className="ck"><input type="checkbox" checked={remove.has(w.id)} onChange={() => setRemove(toggle(remove, w.id))} /><span><Pair word={w} /></span></label></li>)}</ul></details>}
    {found.dupes.length > 0 && <details><summary>{plural(found.dupes.length, 'repeated word')} skipped</summary><p style={{ margin: '6px 0' }}>Only the first one in the file is used.</p><Items words={found.dupes}>{w => ` (${w.topic})`}</Items></details>}
    {found.incomplete.length > 0 && <details><summary>{plural(found.incomplete.length, 'row')} without a word or meaning skipped</summary><Items words={found.incomplete}>{w => ` (${w.topic})`}</Items></details>}
    <details open={clash || !found.words.length}><summary>Columns and sheets</summary><div className="cols">{pick('Spanish', 'es')}{pick('Meaning', 'meaning')}{pick('Topic', 'topic')}</div>
      <label className="ck"><input type="checkbox" checked={map.header} onChange={e => setMap({ ...map, header: e.target.checked })} />The first row is a heading</label>
      {sheets.length > 1 && <ul>{sheets.map((s, i) => <li key={i}><label className="ck"><input type="checkbox" checked={!off.has(i)} onChange={() => setOff(toggle(off, i))} />Use “{s.name}”</label></li>)}</ul>}</details>
    {!first && <p>Your progress on existing words stays.</p>}
    <div className="save"><Button onClick={() => go('/')}>Cancel</Button><Button kind="pri" big wide disabled={nothing || saving || clash} onClick={confirm}>{nothing ? 'Nothing to save' : first ? 'Save my words' : 'Save changes'}</Button></div>
  </div>
}
