import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito'
import '@fontsource-variable/baloo-2'
import '@fontsource-variable/baloo-bhaijaan-2'
import './styles.css'
import { App } from './App.tsx'
import { startEffects } from './effects.ts'
import { load } from './lib/store.ts'

startEffects()
void load()
createRoot(document.getElementById('root')!).render(<App />)
