import { useState } from 'react'
import { Button, Icon, iconColour, plural, Segments, topicIcon } from '../ui.tsx'
import { useStore } from '../lib/store.ts'
import { learned } from '../lib/study.ts'
import { go, start, wordsFor, wordsPath } from '../lib/session.ts'
import type { Count, Direction, Filter, Mode } from '../lib/types.ts'

/** mode, icon, name, description, and the icon whose colour the tile borrows */
const MODES: [Mode, string, string, string, string][] = [['cards', 'cards', 'Flashcards', 'Flip and rate', 'cards'], ['choice', 'target', 'Quiz', 'Pick the answer', 'rocket'], ['type', 'keys', 'Type it', 'Practise spelling', 'mask'], ['match', 'puzzle', 'Match pairs', 'Connect the words', 'family']]

export function Topic({ topic }: { topic: string | null }) {
  const { progress, meta } = useStore()
  const [count, setCount] = useState<Count>(meta.last?.count ?? 10)
  const [dir, setDir] = useState<Direction>(meta.last?.dir ?? 'es')
  const [filter, setFilter] = useState<Filter>('all')
  const words = wordsFor(topic)
  if (!words.length) return <div className="state"><Icon name="book" /><h1>No words here yet</h1><p>This topic has no saved words.</p><Button kind="pri" onClick={() => go('/')}>Back to topics</Button></div>
  return <>
    <div className="top"><Icon name={topicIcon(topic)} /><div><h1>{topic ?? 'All topics'}</h1><p>{plural(words.length)}, {learned(words, progress)} learned</p></div></div>
    <div className="opts">
      <Segments<Count> label="How many" value={count} onChange={setCount} options={[[10, '10'], [20, '20'], ['all', 'All']]} />
      <Segments<Direction> label="Show me first" value={dir} onChange={setDir} options={[['es', 'Spanish'], ['meaning', 'Meaning'], ['mixed', 'Mixed']]} />
      <Segments<Filter> label="Which words" value={filter} onChange={setFilter} options={[['all', 'All'], ['new', 'New'], ['missed', 'Hard'], ['starred', 'Starred']]} />
    </div>
    <h2 style={{ marginBottom: 14 }}>Choose how to play</h2>
    <div className="modes">{MODES.map(([mode, icon, name, text, colour]) => <button key={mode} type="button" className="tile" data-tilt="" style={iconColour(colour)} onClick={() => start({ mode, topic, count, dir, filter })}><Icon name={icon} />{name}<small>{text}</small></button>)}</div>
    <p style={{ marginTop: 26 }}><Button icon="book" onClick={() => go(wordsPath(topic))}>See the word list</Button></p>
  </>
}
