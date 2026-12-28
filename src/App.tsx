import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { calm, enter, setTint, wave } from './effects.ts'
import { Icon, pickFile, topicColour } from './ui.tsx'
import { getState, useStore } from './lib/store.ts'
import { getSession, go } from './lib/session.ts'
import { hideToast, useToast } from './lib/toast.ts'
import { wakeVoice } from './lib/voice.ts'
import { Home } from './screens/Home.tsx'
import { Topic } from './screens/Topic.tsx'
import { Study } from './screens/Study.tsx'
import { Results } from './screens/Results.tsx'
import { WordForm, Words } from './screens/Words.tsx'
import { Import } from './screens/Import.tsx'

const read = () => location.hash.slice(1) || '/'
const decode = (s: string) => { try { return decodeURIComponent(s) } catch { return '' } }
const topicOf = (path: string) => { const m = /^\/(?:topic|words)\/(.+)/.exec(path); return m ? decode(m[1]) : null }
/** Phones often do not recognise .numbers in a filtered picker, so only filter on computers. */
const accept = matchMedia('(pointer: fine)').matches ? '.numbers,.xlsx,.xls,.csv,.json' : undefined

export function App() {
  const { ready, error, meta } = useStore()
  const [path, setPath] = useState(read)
  const [upload, setUpload] = useState<{ file: File; n: number } | null>(null)
  const [adding, setAdding] = useState(false)
  const [over, setOver] = useState(false)
  const main = useRef<HTMLElement>(null), nav = useRef<HTMLElement>(null), pill = useRef<HTMLSpanElement>(null)
  const page = path.split('/')[1], studying = page === 'study' || page === 'results'

  useEffect(() => {
    const on = () => { setPath(read()); scrollTo(0, 0); if (read() !== '/import') setUpload(null) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    document.body.classList.toggle('study', studying)
    main.current?.focus({ preventScroll: true })
    enter(main.current)
    if (page === 'study') {
      const items = getSession()?.items ?? [], topics = new Set(getState().words.filter(w => items.some(i => i.id === w.id)).map(w => w.topic))
      setTint(topicColour(topics.size === 1 ? [...topics][0] : null))
    } else if (page !== 'results') setTint(topicColour(page === 'topic' ? topicOf(path) : null))
  }, [path, page, studying])
  useEffect(() => { if (ready && getState().meta.voiceReady) { const t = setTimeout(wakeVoice, 1500); return () => clearTimeout(t) } }, [ready])

  useEffect(() => {
    const root = document.documentElement
    const paint = () => { root.dataset.look = meta.look ?? 'ocean'; if (meta.theme === 'auto') delete root.dataset.theme; else root.dataset.theme = meta.theme; wave() }
    if (root.dataset.look && document.startViewTransition && !calm()) document.startViewTransition(paint); else paint()
  }, [meta.look, meta.theme])

  // The highlight slides to the current page
  useLayoutEffect(() => {
    const place = () => {
      const a = nav.current?.querySelector<HTMLElement>('[aria-current]'), p = pill.current!
      p.style.cssText = a?.offsetWidth ? `opacity:1;width:${a.offsetWidth}px;height:${a.offsetHeight}px;transform:translate(${a.offsetLeft}px,${a.offsetTop}px)` : 'opacity:0'
    }
    place()
    const ro = new ResizeObserver(place); ro.observe(nav.current!)
    return () => ro.disconnect()
  }, [path])

  const take = (file: File | undefined) => { if (!file) return; setUpload(u => ({ file, n: (u?.n ?? 0) + 1 })); if (read() !== '/import') go('/import') }
  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const onOver = (e: DragEvent) => { if (files(e)) { e.preventDefault(); setOver(true) } }
    const onLeave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false) }
    const onDrop = (e: DragEvent) => { if (files(e)) { e.preventDefault(); setOver(false); take(e.dataTransfer!.files[0]) } }
    document.addEventListener('dragover', onOver); document.addEventListener('dragleave', onLeave); document.addEventListener('drop', onDrop)
    return () => { document.removeEventListener('dragover', onOver); document.removeEventListener('dragleave', onLeave); document.removeEventListener('drop', onDrop) }
  }, [])

  const screen = () => {
    switch (page) {
      case 'topic': case 'all': return <Topic key={path} topic={topicOf(path)} />
      case 'words': return <Words key={path} start={topicOf(path)} onAdd={() => setAdding(true)} />
      case 'study': return <Study />
      case 'results': return <Results />
      case 'import': return <Import key={upload?.n ?? 0} file={upload?.file ?? null} />
      default: return <Home />
    }
  }
  const link = (to: string, icon: string, label: string, current: boolean) => <button type="button" aria-current={current ? 'page' : undefined} onClick={() => go(to)}><Icon name={icon} />{label}</button>
  return <div id="app">
    <nav ref={nav} aria-label="Main"><span className="pill" id="pill" ref={pill} /><b>Palabras</b>
      {link('/', 'house', 'Home', page === '')}{link('/words', 'book', 'My words', page === 'words')}
      <button type="button" onClick={() => setAdding(true)}><Icon name="plus" />Add word</button>
      <button type="button" aria-current={page === 'import' ? 'page' : undefined} onClick={pickFile}><Icon name="upload" />Upload</button>
    </nav>
    <main ref={main} tabIndex={-1} className={over ? 'over-all' : ''}>
      {error && <p className="alert" role="alert"><Icon name="cross" />{error}</p>}
      {ready ? screen() : <h1>Loading your words…</h1>}
    </main>
    <input id="file" type="file" hidden accept={accept} aria-label="Word list file" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; take(f) }} />
    {adding && <WordForm topic={topicOf(path)} onClose={() => setAdding(false)} />}
    <ToastView />
  </div>
}

function ToastView() {
  const t = useToast(), ref = useRef<HTMLDivElement>(null)
  // A popover sits above open dialogs
  useEffect(() => { const el = ref.current; if (t && el?.showPopover) { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover() } }, [t])
  return t && <div id="toast" role="status" ref={ref} popover="manual">{t.text}{t.undo && <button type="button" onClick={() => { t.undo!(); hideToast() }}>Undo</button>}</div>
}
