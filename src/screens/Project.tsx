import { useEffect, useRef, useState } from 'react'
import type { Project } from '../contracts'
import { CLIPS, actionCentre, type ClipId } from '../fixtures'
import { Header, Icon, IconButton, Primary, Quiet, Sheet, type IconName } from '../components/ui'
import { go, swap } from '../router'
import { addVideo, deleteProject, deleteVideo, nextClip, patchProject, useStore, type Video } from '../store'
import { openVideo } from './Home'

const STATUS: Record<Video['status'], string> = { new: 'Not analysed yet', analysed: 'Ready to edit', edited: 'Edit in progress', rendered: 'Reel ready', done: 'Clips ready' }

export function ProjectScreen({ project: p }: { project: Project }) {
  const { videos } = useStore()
  const [menu, setMenu] = useState(false)
  const [add, setAdd] = useState(false)
  const [brief, setBrief] = useState<string | null>(null)
  const list = p.videos.map((v) => videos[v]).filter(Boolean)
  const rules = p.rules.filter((r) => r.status === 'accepted' || r.status === 'off')
  const edited = list.filter((v) => v.firstPlan)
  const match = p.type === 'match_reel'
  return (
    <div className="flex h-full flex-col">
      <Header title={p.name} onBack={() => go('/')} right={<IconButton icon="more" label="Project options" onClick={() => setMenu(true)} />} />
      <div className="scroll flex-1 px-5 pb-6">
        <button onClick={() => setBrief(p.brief)} className="block w-full pt-1 pb-6 text-left text-[18px] leading-snug">
          {p.brief || <span className="text-mute">Add a brief so every video follows the same style.</span>}
          <span className="mt-2 block text-[14px] font-medium text-lime">Edit brief</span>
        </button>

        <h2 className="text-[17px] font-semibold">Videos</h2>
        {!list.length && <p className="mt-2 text-[15px] text-mute">{match ? 'Record or add a match to make your first reel.' : 'Connect a stream to collect your first clips.'}</p>}
        <ul className="mt-2 divide-y divide-line">
          {list.map((v) => (
            <li key={v.id} className="flex items-center">
              <button onClick={() => openVideo(v)} className="flex min-w-0 flex-1 items-center gap-4 py-3 text-left">
                <img src="media/poster.jpg" alt="" className="h-14 w-20 rounded-lg object-cover" style={{ transform: v.clip === 'b' ? 'scaleX(-1)' : undefined }} />
                <span className="min-w-0"><span className="block truncate text-[16px] font-medium">{v.name}</span><span className="block text-[14px] text-mute">{v.clip === 'stream' && v.shorts.length ? `${v.shorts.length} ${v.shorts.length === 1 ? 'clip' : 'clips'}` : v.clip === 'stream' && v.status === 'done' ? 'No clips' : STATUS[v.status]}</span></span>
              </button>
              <IconButton icon="trash" label={`Delete ${v.name}`} className="text-mute" onClick={() => deleteVideo(v.id)} />
            </li>
          ))}
        </ul>

        {match && (
          <>
            <h2 className="mt-8 text-[17px] font-semibold">Learned rules</h2>
            {!rules.length && <p className="mt-2 text-[15px] text-mute">Correct an edit and EasyClipz will offer to remember it.</p>}
            <ul className="mt-1 divide-y divide-line">
              {rules.map((r) => {
                const on = r.status === 'accepted'
                return (
                  <li key={r.id} className="flex items-center gap-2 py-2">
                    <span className={`flex-1 text-[16px] ${on ? '' : 'text-mute line-through'}`}>{r.text}</span>
                    <button
                      role="switch" aria-checked={on} aria-label={r.text} className="grid h-11 w-13 place-items-center"
                      onClick={() => patchProject(p.id, (x) => ({ ...x, rules: x.rules.map((y) => (y.id === r.id ? { ...y, status: on ? 'off' : 'accepted' } : y)) }))}
                    ><span className={`relative h-7 w-12 rounded-full transition ${on ? 'bg-lime' : 'bg-line'}`}><i className={`absolute top-1 size-5 rounded-full transition-all ${on ? 'left-6 bg-ink' : 'left-1 bg-mute'}`} /></span></button>
                    <IconButton icon="trash" label={`Delete rule: ${r.text}`} className="text-mute" onClick={() => patchProject(p.id, (x) => ({ ...x, rules: x.rules.filter((y) => y.id !== r.id) }))} />
                  </li>
                )
              })}
            </ul>
            {edited.length > 0 && (
              <>
                <h2 className="mt-8 mb-3 text-[17px] font-semibold">Corrections you made</h2>
                <div className="flex gap-6">
                  {edited.map((v, i) => (
                    <div key={v.id}>
                      <div className={`font-cond text-[44px] leading-none font-bold tabular-nums ${v.corrections.length ? '' : 'text-lime'}`}>{v.corrections.length}</div>
                      <div className="mt-1 text-[14px] text-mute">Video {i + 1}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
      <div className="px-5 pt-2 pb-6">
        <Primary onClick={() => (match ? setAdd(true) : go(`/p/${p.id}/stream`))}><Icon name="plus" />{match ? 'Add video' : 'Connect a stream'}</Primary>
      </div>

      {add && (
        <Sheet onClose={() => setAdd(false)}>
          <h2 className="mb-3 text-[18px] font-semibold">Add video</h2>
          {([['camera', 'Record a match', `/p/${p.id}/record`], ['gallery', 'Pick from gallery', `/p/${p.id}/gallery`]] as [IconName, string, string][]).map(([icon, text, to]) => (
            <button key={to} onClick={() => go(to)} className="flex h-15 w-full items-center gap-4 border-t border-line text-[17px] font-medium"><Icon name={icon} className="size-6 text-lime" />{text}</button>
          ))}
        </Sheet>
      )}
      {menu && (
        <Sheet onClose={() => setMenu(false)}>
          <h2 className="text-[18px] font-semibold">Delete “{p.name}”?</h2>
          <p className="mt-1 mb-5 text-[15px] text-mute">This removes its videos and learned rules from this phone.</p>
          <div className="flex gap-3">
            <Quiet className="flex-1 bg-line!" onClick={() => setMenu(false)}>Keep it</Quiet>
            <Quiet className="flex-1 bg-pink! text-ink" onClick={() => { deleteProject(p.id); go('/') }}>Delete</Quiet>
          </div>
        </Sheet>
      )}
      {brief !== null && (
        <Sheet onClose={() => setBrief(null)}>
          <label htmlFor="edit-brief" className="text-[18px] font-semibold">Brief</label>
          <textarea id="edit-brief" autoFocus value={brief} onChange={(e) => setBrief(e.target.value)} rows={4} className="my-4 w-full resize-none rounded-2xl bg-night p-4 text-[16px] outline-none ring-1 ring-line focus:ring-lime" />
          <Primary onClick={() => { patchProject(p.id, (x) => ({ ...x, brief: brief.trim() })); setBrief(null) }}>Save brief</Primary>
        </Sheet>
      )}
    </div>
  )
}

export function Gallery({ project }: { project: Project }) {
  const pick = (c: ClipId) => swap(`/v/${addVideo(project.id, c)}/analyse`)
  return (
    <div className="flex h-full flex-col">
      <Header title="Pick a video" onBack={() => go(`/p/${project.id}`)} />
      <div className="scroll flex-1 px-5 pt-2">
        <div className="grid grid-cols-2 gap-3">
          {(['a', 'b'] as const).map((c) => (
            <button key={c} onClick={() => pick(c)} className="text-left">
              <span className="relative block aspect-square overflow-hidden rounded-xl bg-panel">
                <img src="media/poster.jpg" alt="" className="h-full w-full object-cover object-[60%_50%]" style={{ transform: CLIPS[c].mirror ? 'scaleX(-1)' : undefined }} />
                <span className="absolute right-2 bottom-2 rounded bg-night/85 px-1.5 text-[13px] tabular-nums">0:22</span>
              </span>
              <span className="mt-2 block text-[15px] font-medium">{CLIPS[c].name}</span>
              <span className="block text-[13px] text-mute">{CLIPS[c].court}</span>
            </button>
          ))}
        </div>
        <p className="mt-6 text-[14px] text-mute">The demo has two sample matches. The full app opens your phone’s gallery here.</p>
      </div>
    </div>
  )
}

export function Record({ project }: { project: Project }) {
  const video = useRef<HTMLVideoElement>(null)
  const clip = useRef(CLIPS[nextClip(project)]).current
  const [on, setOn] = useState(false)
  const [t, setT] = useState(0)
  const done = useRef(false)
  const stop = () => {
    if (done.current) return
    done.current = true
    swap(`/v/${addVideo(project.id, clip.id)}/analyse`)
  }
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => {
      const v = video.current
      setT((x) => x + 0.1)
      if (v) v.style.objectPosition = `${actionCentre(CLIPS.a, v.currentTime, v.currentTime < 5 ? 'white' : undefined) * 100}% 50%`
    }, 100)
    return () => clearInterval(id)
  }, [on])
  return (
    <div className="relative h-full overflow-hidden bg-black">
      <video ref={video} src={clip.src} poster="media/poster.jpg" muted playsInline onEnded={stop} className="absolute inset-0 h-full w-full object-cover object-[60%_50%] transition-[object-position] duration-500" style={{ transform: clip.mirror ? 'scaleX(-1)' : undefined }} />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-linear-to-b from-black/70 to-transparent p-2 pb-10">
        <IconButton icon="close" label="Close camera" onClick={() => go(`/p/${project.id}`)} />
        {on && <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-[15px] tabular-nums"><i className="size-2.5 animate-pulse rounded-full bg-pink" />0:{String(Math.floor(t)).padStart(2, '0')}</span>}
        <span className="size-11" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-5 bg-linear-to-t from-black/80 to-transparent pt-16 pb-10">
        <p className="text-[16px]">{on ? 'Tap to stop when the point is over' : 'Prop the phone up behind the court'}</p>
        <button
          aria-label={on ? 'Stop recording' : 'Start recording'} className="grid size-20 place-items-center rounded-full border-4 border-white"
          onClick={() => { if (on) return stop(); setOn(true); void video.current?.play().catch(() => {}) }}
        ><i className={`bg-pink transition-all ${on ? 'size-8 rounded-lg' : 'size-16 rounded-full'}`} /></button>
      </div>
    </div>
  )
}
