export interface WordInput { es: string; meaning: string; topic: string }
export interface Word extends WordInput { id: string; isNew?: boolean }

export type Rating = 'again' | 'hard' | 'easy'
export interface Progress { level?: number; due?: number; seen?: number; missed?: boolean; starred?: boolean }
export type ProgressMap = Record<string, Progress>

export interface Streak { day?: string; count?: number }
export type Theme = 'auto' | 'light' | 'dark'
/** Which side is shown first. */
export type Side = 'es' | 'meaning'
export type Direction = Side | 'mixed'
export type Mode = 'cards' | 'choice' | 'type' | 'match'
export type Filter = 'all' | 'new' | 'starred' | 'missed'
export type Count = 10 | 20 | 'all'

export interface SessionConfig {
  mode: Mode
  /** null means every topic */
  topic: string | null
  count: Count
  dir: Direction
  filter: Filter
}
export type Look = 'ocean' | 'sunset' | 'garden'
export interface Meta {
  theme: Theme
  streak: Streak
  look?: Look
  last?: SessionConfig
  voice?: 'man' | 'woman'
  slow?: boolean
  /** The voice files are already on this device */
  voiceReady?: boolean
  /** Times a card was swiped; the swipe hint stops after two */
  swiped?: number
}
export interface Saved { words: Word[]; progress: ProgressMap; meta: Meta }

export interface Sheet { name: string; rows: string[][] }
/** Column positions; topic is -1 when the sheet name is the topic. */
export interface ColumnMap { es: number; meaning: number; topic: number; header: boolean; cols: number }
export interface Extracted { words: WordInput[]; dupes: (WordInput & { kept: WordInput })[]; incomplete: WordInput[] }
export interface Diff { added: WordInput[]; updated: { id: string; from: Word; to: WordInput }[]; same: number; missing: Word[] }
export interface AnswerCheck { ok: boolean; accent?: boolean; other?: string }
