import { useEffect, useRef, useState } from 'react'
import type { Project, ProjectType } from '../contracts'
import { SCRIPTED_BRIEF, STREAM_BRIEF } from '../fixtures'
import { useDictation } from '../components/MicInput'
import { Bars, Header, Icon, Primary } from '../components/ui'
import { go, swap } from '../router'
import { addProject, reset, useStore, type Video } from '../store'

export const openVideo = (v: Video) => {
  if (v.clip === 'stream') return go(`/v/${v.id}/live`)
  go(v.status === 'new' ? `/v/${v.id}/analyse` : v.status === 'rendered' ? `/v/${v.id}/reel` : `/v/${v.id}`)
}

export function Home({ toast }: { toast: (m: string) => void }) {
  const { projects, videos } = useStore()
  const press = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hold = () => { press.current = setTimeout(() => { reset(); toast('Demo reset') }, 900) }
  const letGo = () => clearTimeout(press.current)
  return (
    <div className="scroll h-full pb-28">
      <div className="px-5 pt-4">
        <div onPointerDown={hold} onPointerUp={letGo} onPointerLeave={letGo} onContextMenu={(e) => e.preventDefault()} className="inline-flex touch-none items-center gap-2 select-none">
          <img src="icon-192.png" alt="" draggable={false} className="size-7 rounded-lg" />
          <span className="text-[17px] font-semibold">EasyClipz</span>
        </div>
      </div>
      <Hero />
      <div className="px-5">
        <h1 className="font-cond text-[42px] leading-[.95] font-bold">Make your videos<br />come to life.</h1>
        <p className="mt-3 text-[16px] text-mute">Film it. Say how you want it. Share the reel.</p>
        <div className="mt-6 mb-2 flex items-center justify-between">
          <h2 className="text-[17px] font-semibold">Projects</h2>
          <button onClick={() => go('/new')} className="-mr-2 flex h-11 items-center gap-1 px-2 text-[15px] font-medium text-lime"><Icon name="plus" className="size-4" />New</button>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {projects.map((p) => <li key={p.id}><ProjectRow p={p} videos={p.videos.map((v) => videos[v]).filter(Boolean)} /></li>)}
          {!projects.length && <li className="py-8 text-mute">No projects yet. Create one to set your editing style.</li>}
        </ul>
      </div>
    </div>
  )
}

function ProjectRow({ p, videos }: { p: Project; videos: Video[] }) {
  const rules = p.rules.filter((r) => r.status === 'accepted').length
  const bits = [videos.length ? `${videos.length} ${videos.length === 1 ? 'video' : 'videos'}` : 'No videos yet']
  if (rules) bits.push(`${rules} learned ${rules === 1 ? 'rule' : 'rules'}`)
  return (
    <button onClick={() => go(`/p/${p.id}`)} className="flex w-full items-center gap-4 py-4 text-left">
      <span className={`grid size-12 place-items-center rounded-xl text-ink ${p.type === 'match_reel' ? 'bg-lime' : 'bg-pink'}`}><Icon name={p.type === 'match_reel' ? 'reel' : 'live'} className="size-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-medium">{p.name}</span>
        <span className="block text-[14px] text-mute">{bits.join(', ')}</span>
      </span>
      <Icon name="right" className="size-5 text-mute" />
    </button>
  )
}

/** Raw clip on the left, finished reel on the right, with a divider that can be dragged. */
function Hero() {
  const [x, setX] = useState(52)
  const touched = useRef(false)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tick = (n: number) => { if (!touched.current) { setX(50 + Math.sin((n - t0) / 1500) * 38); raf = requestAnimationFrame(tick) } }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return
    touched.current = true
    const r = e.currentTarget.getBoundingClientRect()
    setX(Math.max(4, Math.min(96, ((e.clientX - r.left) / r.width) * 100)))
  }
  return (
    <div onPointerDown={drag} onPointerMove={drag} className="relative my-5 aspect-[4/3] cursor-ew-resize touch-pan-y overflow-hidden bg-night" aria-label="Raw clip compared with the finished reel" role="img">
      <video src="media/raw.mp4#t=4" poster="media/poster.jpg" autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover object-[62%_50%]" />
      <div className="absolute inset-0 bg-night" style={{ clipPath: `inset(0 0 0 ${x}%)` }}>
        <video src="media/broadcast.mp4#t=6" autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover object-[50%_44%]" />
      </div>
      <div className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white" style={{ left: `${x}%` }} />
      <span className="absolute bottom-3 left-5 rounded bg-night/80 px-2 py-0.5 text-[13px] font-medium" style={{ opacity: x > 24 ? 1 : 0 }}>Raw</span>
      <span className="absolute right-5 bottom-3 rounded bg-lime px-2 py-0.5 text-[13px] font-medium text-ink" style={{ opacity: x < 76 ? 1 : 0 }}>Reel</span>
    </div>
  )
}

const TYPES: { type: ProjectType; name: string; text: string; icon: 'reel' | 'live' }[] = [
  { type: 'match_reel', name: 'Match reel', text: 'One match in, one broadcast-style reel out', icon: 'reel' },
  { type: 'stream_clipper', name: 'Stream clipper', text: 'Short clips pulled from a live stream', icon: 'live' },
]
export function NewProject() {
  const [name, setName] = useState('')
  const [type, setType] = useState<ProjectType>('match_reel')
  const [brief, setBrief] = useState('')
  const { listening, start } = useDictation(type === 'match_reel' ? SCRIPTED_BRIEF : STREAM_BRIEF, setBrief, setBrief)
  const create = () => swap(`/p/${addProject(name.trim(), type, brief.trim())}`)
  return (
    <div className="flex h-full flex-col">
      <Header title="New project" onBack={() => go('/')} />
      <div className="scroll flex-1 space-y-7 px-5 pt-3 pb-6">
        <label className="block">
          <span className="text-[15px] font-medium">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} placeholder="Sunday league" className="mt-2 h-13 w-full rounded-2xl bg-panel px-4 text-[16px] ring-1 ring-line outline-none placeholder:text-mute focus:ring-lime" />
        </label>
        <div role="radiogroup" aria-label="Type" className="space-y-2">
          <span className="text-[15px] font-medium">What are you making?</span>
          {TYPES.map((x) => (
            <button key={x.type} role="radio" aria-checked={type === x.type} onClick={() => setType(x.type)} className={`flex w-full items-center gap-4 rounded-2xl bg-panel p-4 text-left ring-1 ${type === x.type ? 'ring-2 ring-lime' : 'ring-line'}`}>
              <Icon name={x.icon} className={`size-6 ${type === x.type ? 'text-lime' : 'text-mute'}`} />
              <span><span className="block text-[16px] font-medium">{x.name}</span><span className="block text-[14px] text-mute">{x.text}</span></span>
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="brief" className="text-[15px] font-medium">How should it be edited?</label>
          <div className={`mt-2 rounded-2xl bg-panel ring-1 ${listening ? 'ring-lime' : 'ring-line'}`}>
            <textarea id="brief" value={brief} readOnly={listening} onChange={(e) => setBrief(e.target.value)} rows={3} placeholder="Describe your style once. Every video here follows it." className="w-full resize-none bg-transparent px-4 pt-3 text-[16px] outline-none placeholder:text-mute" />
            <button onClick={start} disabled={listening} className="flex h-11 items-center gap-2 px-4 text-[15px] font-medium text-lime">{listening ? <><Bars />Listening</> : <><Icon name="mic" className="size-4" />Say it instead</>}</button>
          </div>
        </div>
      </div>
      <div className="px-5 pt-2 pb-6"><Primary disabled={!name.trim() || listening} onClick={create}>Create project</Primary></div>
    </div>
  )
}

export function Reels() {
  const { videos, projects } = useStore()
  const done = Object.values(videos).filter((v) => v.status === 'rendered' || v.shorts.length).reverse()
  return (
    <div className="scroll h-full px-5 pt-5 pb-28">
      <h1 className="text-[24px] font-semibold">Reels</h1>
      {!done.length && <p className="mt-3 text-[16px] text-mute">Finished reels and clips show up here.</p>}
      <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5">
        {done.map((v) => (
          <button key={v.id} onClick={() => openVideo(v)} className="text-left">
            <span className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-panel">
              <img src="media/poster.jpg" alt="" className="h-full w-full object-cover object-[62%_50%]" style={{ transform: v.clip === 'b' ? 'scaleX(-1)' : undefined }} />
              {v.shorts.length > 0 && <span className="absolute right-2 bottom-2 rounded bg-pink px-2 py-0.5 text-[13px] font-medium text-ink">{v.shorts.length} {v.shorts.length === 1 ? 'clip' : 'clips'}</span>}
            </span>
            <span className="mt-2 block truncate text-[15px] font-medium">{v.name}</span>
            <span className="block truncate text-[13px] text-mute">{projects.find((p) => p.id === v.projectId)?.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
