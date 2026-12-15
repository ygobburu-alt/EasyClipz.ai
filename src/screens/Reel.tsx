import { useEffect, useRef, useState } from 'react'
import { outputLength, type Project } from '../contracts'
import { PlanPlayer, type PlayerHandle } from '../components/PlanPlayer'
import { Header, Icon, PlayIcon, Primary, Quiet } from '../components/ui'
import { CLIPS, type ClipId } from '../fixtures'
import { go } from '../router'
import { save, share } from '../stages/publish'
import { secs } from '../stages/plan'
import { patchVideo, planKey, type Video } from '../store'

const STEPS = ['Joining clips', 'Framing for portrait', 'Drawing graphics', 'Mixing sound']

export function Reel({ video: v, project: p, toast }: { video: Video; project: Project; toast: (m: string) => void }) {
  const plan = v.plan!
  const key = planKey(plan)
  const player = useRef<PlayerHandle>(null)
  const [playing, setPlaying] = useState(false)
  const [pct, setPct] = useState(v.renderedKey === key ? 100 : 0)
  const ready = pct >= 100
  useEffect(() => {
    if (ready) return
    const t0 = performance.now()
    const id = setInterval(() => setPct(Math.min(100, ((performance.now() - t0) / 3200) * 100)), 60)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (!ready) return
    if (v.renderedKey !== key) patchVideo(v.id, () => ({ status: 'rendered', renderedKey: key }))
    const id = setTimeout(() => player.current?.play(), 250)
    return () => clearTimeout(id)
  }, [ready])

  return (
    <div className="flex h-full flex-col">
      <Header title={v.name} onBack={() => go(`/v/${v.id}`)} right={<button onClick={() => go(`/p/${p.id}`)} className="h-11 px-4 text-[15px] font-medium text-lime">Done</button>} />
      <div className="flex min-h-0 flex-1 items-center justify-center px-5">
        <button aria-label={playing ? 'Pause reel' : 'Play reel'} disabled={!ready} onClick={() => player.current?.toggle()} className="relative flex h-full max-w-full items-center">
          <PlanPlayer ref={player} clip={CLIPS[v.clip as ClipId]} plan={plan} view="reel" onPlaying={setPlaying} className={`h-full max-w-full rounded-2xl transition-opacity duration-500 ${ready ? '' : 'opacity-25'}`} />
          {ready && !playing && <span className="absolute inset-0 grid place-items-center"><span className="grid size-18 place-items-center rounded-full bg-night/85"><PlayIcon playing={false} className="size-9" /></span></span>}
          {!ready && (
            <span className="absolute inset-0 grid place-items-center text-center">
              <span><span className="block font-cond text-[72px] leading-none font-bold tabular-nums">{Math.round(pct)}%</span><span className="mt-2 block text-[16px]">{STEPS[Math.min(3, Math.floor(pct / 25))]}</span></span>
            </span>
          )}
        </button>
      </div>
      <div className="px-5 pt-4 pb-6">
        <div className="flex gap-3">
          <Primary disabled={!ready} onClick={async () => { player.current?.pause(); const m = await share(); if (m) toast(m) }}><Icon name="share" />Share</Primary>
          <Quiet disabled={!ready} onClick={() => toast(save())} aria-label="Save"><Icon name="save" /></Quiet>
        </div>
        <p className="mt-3 text-center text-[13px] text-mute">{secs(outputLength(plan))} preview with your edits. Share and Save use a sample render.</p>
      </div>
    </div>
  )
}
