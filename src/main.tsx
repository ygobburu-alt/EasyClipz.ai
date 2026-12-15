import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './index.css'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Icon, Sheet, type IconName } from './components/ui'
import { go, swap, usePath } from './router'
import { useStore } from './store'
import { Analyse } from './screens/Analyse'
import { Editor } from './screens/Editor'
import { Home, NewProject, Reels } from './screens/Home'
import { Gallery, ProjectScreen, Record } from './screens/Project'
import { Reel } from './screens/Reel'
import { Connect, Live } from './screens/Stream'

function App() {
  const path = usePath()
  const { projects, videos } = useStore()
  const [note, setNote] = useState('')
  const [about, setAbout] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const toast = (m: string) => { setNote(m); clearTimeout(timer.current); timer.current = setTimeout(() => setNote(''), 2600) }

  const [, a, id, sub] = path.split('/')
  const video = a === 'v' ? videos[id] : undefined
  const project = projects.find((p) => p.id === (a === 'p' ? id : video?.projectId))
  let screen: React.ReactNode = null
  if (path === '/') screen = <Home toast={toast} />
  else if (a === 'reels') screen = <Reels />
  else if (a === 'new') screen = <NewProject />
  else if (a === 'p' && project) {
    screen = sub === 'record' ? <Record project={project} /> : sub === 'gallery' ? <Gallery project={project} /> : sub === 'stream' ? <Connect project={project} /> : <ProjectScreen project={project} />
  } else if (video && project) {
    if (video.clip === 'stream') screen = <Live video={video} />
    else if (sub === 'analyse' || video.status === 'new') screen = <Analyse video={video} />
    else if (sub === 'reel' && video.plan) screen = <Reel video={video} project={project} toast={toast} />
    else screen = <Editor video={video} project={project} />
  }
  // A link to something that was deleted or reset goes home.
  useEffect(() => { if (!screen) swap('/') })

  const tabs = path === '/' || a === 'reels'
  return (
    <div className="mx-auto flex h-dvh max-w-[430px] flex-col overflow-hidden bg-night">
      <button onClick={() => setAbout(true)} className="h-6 shrink-0 bg-panel text-center text-[12px] font-medium text-mute">Demo with sample data</button>
      <main className="relative min-h-0 flex-1">
        <div key={path} className="h-full">{screen}</div>
        {tabs && (
          <nav className="absolute inset-x-0 bottom-0 z-20 flex h-20 items-start border-t border-line bg-night px-8 pt-2">
            <Tab icon="home" text="Home" on={path === '/'} to="/" />
            <button aria-label="New project" onClick={() => go('/new')} className="mx-6 grid size-14 -translate-y-5 place-items-center rounded-full bg-lime text-ink"><Icon name="plus" className="size-7" /></button>
            <Tab icon="reel" text="Reels" on={a === 'reels'} to="/reels" />
          </nav>
        )}
        {note && <div role="status" className="rise absolute inset-x-6 bottom-28 z-50 rounded-xl bg-white px-4 py-3 text-center text-[15px] font-medium text-ink">{note}</div>}
        {about && (
          <Sheet onClose={() => setAbout(false)}>
            <h2 className="text-[20px] font-semibold">About this demo</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-mute">This is a scripted walkthrough. The match, events, edits and captions are samples prepared in advance. The timeline, your corrections and the rules you save do work, and stay on this phone.</p>
            <p className="mt-3 text-[16px] text-mute">Hold the logo on Home to start again.</p>
          </Sheet>
        )}
      </main>
    </div>
  )
}
const Tab = ({ icon, text, on, to }: { icon: IconName; text: string; on: boolean; to: string }) => (
  <button onClick={() => go(to)} aria-current={on ? 'page' : undefined} className={`flex h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${on ? 'text-white' : 'text-mute'}`}><Icon name={icon} className="size-6" />{text}</button>
)

createRoot(document.getElementById('root')!).render(<App />)
