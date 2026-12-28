// The Spanish voice runs inside the page (public/voice/worker.mjs), so it never depends on the device's language.
import { getState, setMeta } from './store.ts'
import { spoken } from './text.ts'
import { hideToast, toast } from './toast.ts'

type Message = { progress: number } | { ready: 1 } | { id: number; pcm?: Float32Array<ArrayBuffer>; error?: string } | { error: string }
const RATE = 22050
let worker: Worker | undefined, status: 'off' | 'loading' | 'ready' | 'failed' = 'off'
let audio: AudioContext | undefined, playing: AudioBufferSourceNode | undefined, nextId = 0, wanted = 0
const waiting = new Map<number, (pcm: Float32Array<ArrayBuffer> | null) => void>()
const heard = new Map<string, Float32Array<ArrayBuffer>>()

function failed() { status = 'failed'; waiting.forEach(f => f(null)); waiting.clear() }

export function wakeVoice() {
  if (worker || status === 'failed') return
  status = 'loading'
  try { worker = new Worker(new URL('voice/worker.mjs', document.baseURI), { type: 'module' }) } catch { return failed() }
  worker.onerror = failed
  worker.onmessage = ({ data: d }: MessageEvent<Message>) => {
    if ('progress' in d) { if (wanted && status === 'loading') toast(`Getting the Spanish voice ready (first time only): ${Math.round(d.progress * 100)}%`) }
    else if ('ready' in d) { status = 'ready'; if (wanted) hideToast(); if (!getState().meta.voiceReady) setMeta({ voiceReady: true }) }
    else if ('id' in d) { waiting.get(d.id)?.(d.pcm ?? null); waiting.delete(d.id) }
    else failed()
  }
}

/** Used only when the built-in voice cannot load. */
function deviceVoice(text: string) {
  const voice = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis.getVoices().find(v => /^es([-_]|$)/i.test(v.lang))
  if (!voice) return toast('The Spanish voice could not load. Check your connection and reopen the page.')
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice; u.lang = voice.lang; u.rate = 0.9
  speechSynthesis.cancel(); speechSynthesis.speak(u)
}

export async function speak(es: string) {
  const text = spoken(es)
  if (!text) return
  audio ??= new AudioContext()
  void audio.resume()
  const turn = ++wanted
  wakeVoice()
  const { meta } = getState(), sid = meta.voice === 'woman' ? 1 : 0, len = meta.slow ? 1.75 : 1.25, key = `${sid}|${len}|${text}`
  let pcm = heard.get(key) ?? null
  if (!pcm && status !== 'failed' && worker) {
    if (status === 'loading') toast(meta.voiceReady ? 'Waking up the Spanish voice…' : 'Getting the Spanish voice ready (first time only)…')
    const id = ++nextId
    pcm = await new Promise(ok => { waiting.set(id, ok); worker!.postMessage({ id, text, sid, len }) })
    if (pcm) { heard.set(key, pcm); if (heard.size > 300) heard.delete(heard.keys().next().value!) }
  }
  if (turn !== wanted) return
  if (!pcm) return deviceVoice(text)
  if (!pcm.length) return
  const buffer = audio.createBuffer(1, pcm.length, RATE)
  buffer.copyToChannel(pcm, 0)
  playing?.stop()
  playing = audio.createBufferSource()
  playing.buffer = buffer; playing.connect(audio.destination); playing.start()
}
