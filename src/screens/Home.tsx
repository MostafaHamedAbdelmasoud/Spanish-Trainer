import { Bar, Button, Icon, pickFile, plural, Segments, topicIcon, topicStyle } from '../ui.tsx'
import { setMeta, useStore } from '../lib/store.ts'
import { groupTopics } from '../lib/importer.ts'
import { learned, mastery, streakNow } from '../lib/study.ts'
import { defaults, go, start, startNew, topicPath } from '../lib/session.ts'
import { speak } from '../lib/voice.ts'
import type { Look, Theme, Word } from '../lib/types.ts'

const LOOKS: [Look, string, string, string, string][] = [['ocean', 'Ocean', '#0A5FC0', '#0A7D92', '#FF8468'], ['sunset', 'Sunset', '#B8302F', '#F08A4B', '#FFD15C'], ['garden', 'Garden', '#0A6A4C', '#6DB04A', '#FFD15C']]

export function Home() {
  const { words, progress, meta } = useStore()
  if (!words.length) return <section className="hero empty"><div><h1>Bring your Spanish words</h1><p>Upload your word list and start playing with flashcards and quizzes.</p>
    <Button kind="yel" big icon="upload" onClick={pickFile}>Upload my words</Button><small>Works with Numbers, Excel and CSV. Each sheet becomes a topic: Spanish in the first column, meaning in the second.</small></div><Icon name="upload" /></section>

  const now = Date.now(), streak = streakNow(meta.streak)
  const fresh = words.filter(w => w.isNew).length
  const due = words.filter(w => progress[w.id]?.seen && (progress[w.id].due ?? 0) <= now).length
  const topics: [string | null, Word[]][] = [[null, words], ...groupTopics(words)]
  return <>
    <section className="hero"><div>
      <h1>{fresh ? `${plural(fresh, 'new word')} waiting` : due ? `${plural(due)} to review` : 'Ready for today?'}</h1>
      <p>{fresh ? 'Meet the words you just added.' : due ? 'A quick review now keeps them in your head.' : 'Ten words take about two minutes.'}</p>
      <Button kind="yel" big icon="cards" onClick={() => fresh ? startNew() : start({ ...defaults, dir: meta.last?.dir ?? 'es' })}>{fresh ? 'Study new words' : 'Continue studying'}</Button>
      <div className="stats"><span><Icon name="flame" />{streak ? `${plural(streak, 'day')} in a row` : 'Start a streak today'}</span><span><Icon name="trophy" />{learned(words, progress)} of {words.length} learned</span></div>
    </div><Icon name="cards" /></section>
    <div className="row"><h2>Your topics</h2><Button icon="upload" onClick={pickFile}>Update my words</Button></div>
    <div className="grid">{topics.map(([t, list]) => <button key={t ?? '\0all'} type="button" className="tile" data-topic="" data-tilt="" style={topicStyle(t)} onClick={() => go(topicPath(t))}>
      <Icon name={topicIcon(t)} />{t ?? 'All topics'}<small>{plural(list.length)}, {learned(list, progress)} learned</small><Bar value={mastery(list, progress)} /></button>)}</div>
    <section className="looks"><h2>Colours</h2>
      <div className="look">{LOOKS.map(([k, name, a, b, c]) => <Button key={k} aria-pressed={(meta.look ?? 'ocean') === k} onClick={() => setMeta({ look: k })}><i style={{ '--a': a, '--b': b, '--c': c }} />{name}</Button>)}</div>
      <div className="look"><Segments<Theme> label="Light or dark" value={meta.theme} onChange={theme => setMeta({ theme })} options={[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} /></div></section>
    <section className="looks"><h2>Spanish voice</h2><div className="look voice">
      <select aria-label="Voice" value={meta.voice ?? 'man'} onChange={e => { setMeta({ voice: e.target.value as 'man' | 'woman' }); void speak('Hola, ¿cómo estás?') }}><option value="man">Man, Spain</option><option value="woman">Woman, Spain</option></select>
      <select aria-label="Speed" value={meta.slow ? 'slow' : 'normal'} onChange={e => setMeta({ slow: e.target.value === 'slow' })}><option value="normal">Normal speed</option><option value="slow">Slow</option></select>
      <Button icon="speaker" onClick={() => void speak('Hola, ¿cómo estás? Vamos a aprender español.')}>Listen</Button></div>
      <p className="note">Voice: Sharvard corpus, University of Edinburgh, CC BY 3.0</p></section>
  </>
}
