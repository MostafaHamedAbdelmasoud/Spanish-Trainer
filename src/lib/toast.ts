import { useSyncExternalStore } from 'react'

export interface Toast { text: string; undo?: () => void }
let current: Toast | null = null, timer = 0
const listeners = new Set<() => void>()
const emit = (t: Toast | null) => { current = t; listeners.forEach(f => f()) }

export function toast(text: string, undo?: () => void) {
  clearTimeout(timer)
  emit({ text, undo })
  timer = window.setTimeout(() => emit(null), undo ? 7000 : 3500)
}
export const hideToast = () => emit(null)
export const useToast = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f) } }, () => current)
