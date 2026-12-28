import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { speak } from './lib/voice.ts'
import { toggleStar, useStore } from './lib/store.ts'
import type { Side, Word } from './lib/types.ts'

const files = import.meta.glob<string>('./icons/*.webp', { eager: true, import: 'default', query: '?url' })
export const Icon = ({ name, className, alt = '' }: { name: string; className?: string; alt?: string }) =>
  <img className={className} src={files[`./icons/${name}.webp`]} alt={alt} draggable={false} decoding="sync" />

const TOPICS: [RegExp, string][] = [
  [/phrase|frase|express|everyday/i, 'bubble'], [/verb/i, 'rocket'], [/feel|descri|adject|emo/i, 'mask'], [/famil|people|gente/i, 'family'],
  [/body|cuerpo|health/i, 'hand'], [/food|cook|comida|kitchen/i, 'pot'], [/cloth|colou?r|ropa/i, 'shirt'], [/home|house|object|casa/i, 'house'],
  [/place|city|ciudad|travel/i, 'city'], [/natur|animal|weather/i, 'tree'], [/time|day|date|tiempo/i, 'clock'], [/idea|concept|abstract/i, 'bulb'], [/sport|media|event/i, 'ticket'],
]
const COLOURS: Record<string, string> = {
  rocket: '#FF7F66', mask: '#F5B82E', family: '#22A699', hand: '#F29A66', pot: '#EE6C4D', shirt: '#1FA7A0', house: '#3FA7DD', city: '#3D8FD1',
  tree: '#4DB36A', clock: '#2BA9B8', bubble: '#F4775E', bulb: '#EDB02B', ticket: '#F08A4B', book: '#2F9FC4', cards: '#35B6D6',
}
/** null is "All topics". */
export const topicIcon = (t: string | null) => t === null ? 'cards' : TOPICS.find(([re]) => re.test(t))?.[1] ?? 'book'
export const topicColour = (t: string | null) => COLOURS[topicIcon(t)]
export const iconColour = (icon: string) => ({ '--tc': COLOURS[icon] })
export const topicStyle = (t: string | null) => ({ '--tc': topicColour(t) })

type Kind = 'pri' | 'yel' | 'cor' | 'grn'
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { kind?: Kind; icon?: string; big?: boolean; wide?: boolean }
export function Button({ kind, icon, big, wide, children, ...rest }: ButtonProps) {
  return <button type="button" {...rest} className={['b', kind, big && 'big', wide && 'wide'].filter(Boolean).join(' ')}>{icon && <Icon name={icon} />}{children}</button>
}

const PATHS = { back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M5 5l14 14M19 5L5 19' }
export const Glyph = ({ name }: { name: keyof typeof PATHS }) =>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>

export const SpeakButton = ({ word }: { word: Word }) => <button type="button" className="ic" aria-label={`Hear ${word.es}`} onClick={() => void speak(word.es)}><Icon name="speaker" /></button>
export function StarButton({ word }: { word: Word }) {
  const on = !!useStore().progress[word.id]?.starred
  return <button type="button" className={`ic ${on ? '' : 'off'}`} aria-pressed={on} aria-label={`Star ${word.es}`} onClick={() => toggleStar(word.id)}><Icon name="star" /></button>
}

export const other = (s: Side): Side => s === 'es' ? 'meaning' : 'es'
/** One side of a word, in its own language and reading direction. */
export const Text = ({ word, side }: { word: { es: string; meaning: string }; side: Side }) => side === 'es' ? <span lang="es">{word.es}</span> : <span dir="auto">{word.meaning}</span>
export function BigWord({ word, side }: { word: Word; side: Side }) {
  return <div className={`w ${word[side].length > 22 ? 'l' : ''}`} lang={side === 'es' ? 'es' : undefined} dir={side === 'es' ? undefined : 'auto'}>{word[side]}</div>
}
export const Pair = ({ word }: { word: { es: string; meaning: string } }) => <><b lang="es">{word.es}</b> = <bdi>{word.meaning}</bdi></>

export const Bar = ({ value }: { value: number }) => <span className="bar"><i style={{ width: `${value}%` }} /></span>

export function Segments<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <fieldset><legend>{label}</legend><div className="seg">
    {options.map(([v, text]) => <label key={v}><input type="radio" name={label} checked={value === v} onChange={() => onChange(v)} /><span>{text}</span></label>)}
  </div></fieldset>
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}><div className="stack"><h2>{title}</h2>{children}</div></dialog>
}

/** Study shortcuts. Off while typing, in a dialog, or with a modifier held. */
export function useKeys(fn: (key: string, e: KeyboardEvent) => void) {
  const ref = useRef(fn)
  useEffect(() => { ref.current = fn })
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || document.querySelector('dialog[open]') || t.closest('input, textarea, select')) return
      if ((e.key === ' ' || e.key === 'Enter') && t.closest('button, a')) return // The focused control handles it
      ref.current(e.key, e)
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [])
}

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export const plural = (n: number, one = 'word') => `${n} ${one}${n === 1 ? '' : 's'}`
export const pickFile = () => document.getElementById('file')!.click()
