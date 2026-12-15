import { useEffect, useRef, useState } from 'react'
import { PlanPlayer, type PlayerHandle } from '../components/PlanPlayer'
import { Bars, Header, Quiet } from '../components/ui'
import { CLIPS, type ClipId } from '../fixtures'
import { go, swap } from '../router'
import { patchVideo, type Video } from '../store'

const SPEED = 3 // the scripted scan runs at three times real time
const DOT: Record<string, string> = { rally: 'bg-amber', sprint: 'bg-pink', lunge: 'bg-lime', smash: 'bg-lime', audio_peak: 'bg-sky' }

export function Analyse({ video: v }: { video: Video }) {
  const clip = CLIPS[v.clip as ClipId]
  const D = clip.track.duration
  const player = useRef<PlayerHandle>(null)
  const [t, setT] = useState(0)
  const finished = useRef(false)
  const seen = useRef(0)
  const finish = () => {
    if (finished.current) return
    finished.current = true
    patchVideo(v.id, () => ({ status: 'analysed' }))
    swap(`/v/${v.id}`)
  }
  useEffect(() => {
    // Follows the video, but the clock keeps it moving if the video stalls or cannot play.
    player.current?.play()
    const t0 = performance.now()
    const id = setInterval(() => {
      const clock = ((performance.now() - t0) / 1000) * SPEED
      const now = Math.max(seen.current, clock - 4)
      setT(Math.min(D, now > D - 0.3 ? D : now))
      if (clock > D + 3 && now > D - 0.3) finish()
    }, 90)
    return () => clearInterval(id)
  }, [])

  const found = clip.track.events.filter((e) => t >= (e.type === 'rally' ? e.start + 1 : e.end))
  return (
    <div className="flex h-full flex-col">
      <Header title={v.name} onBack={() => go(`/p/${v.projectId}`)} />
      <PlanPlayer ref={player} clip={clip} plan={null} view="source" muted rate={SPEED} onTime={(x) => { seen.current = x }} className="w-full" />
      <div className="scroll flex-1 px-5 pt-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-3 text-[20px] font-semibold">{t < D ? <><span className="text-lime"><Bars /></span>Watching your match</> : 'Done'}</h2>
          <span className="text-[14px] text-mute tabular-nums">{Math.round((t / D) * 100)}%</span>
        </div>
        <div className="relative mt-4 h-12 overflow-hidden rounded-lg bg-panel" aria-hidden="true">
          <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${clip.track.wave.length} 48`} preserveAspectRatio="none">
            {clip.track.wave.map((a, i) => i / 10 < t && <rect key={i} x={i + 0.15} width=".7" y={24 - a * 18} height={Math.max(1.5, a * 36)} className="fill-sky/50" />)}
          </svg>
          {found.map((e) => (
            <i key={e.id} className={`rise absolute rounded-sm ${e.type === 'rally' ? 'top-1 h-1.5' : 'bottom-1 h-2.5'} ${DOT[e.type]}`} style={{ left: `${(e.start / D) * 100}%`, width: `${((Math.min(t, e.end) - e.start) / D) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-3">
          {found.map((e) => (
            <li key={e.id} className="rise flex h-10 items-center gap-3 text-[16px]">
              <i className={`size-2.5 rounded-full ${DOT[e.type]}`} />
              <span className="flex-1">{e.label}</span>
              <span className="text-[14px] text-mute tabular-nums">{e.type === 'rally' && t < e.end ? 'in play' : `${(e.end - e.start).toFixed(1)} s`}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="px-5 pt-2 pb-6"><Quiet className="w-full" onClick={finish}>{t < D ? 'Skip ahead' : 'Open timeline'}</Quiet></div>
    </div>
  )
}
