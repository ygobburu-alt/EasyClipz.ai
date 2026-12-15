import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { clipsOf, speedAt, type EditPlan, type Op } from '../contracts'
import { actionCentre, boxAt, type ClipMeta } from '../fixtures'
import { startBeat, stopBeat } from './beat'

export interface PlayerHandle { toggle(): void; play(): void; pause(): void; seek(t: number): void }
interface Props {
  clip: ClipMeta
  plan: EditPlan | null
  /** source: the whole frame with player boxes. reel: the finished 9:16 edit. */
  view: 'source' | 'reel'
  ref?: Ref<PlayerHandle>
  onTime?: (t: number) => void
  onPlaying?: (p: boolean) => void
  muted?: boolean
  /** Playback speed when there is no plan. */
  rate?: number
  className?: string
}
const ASPECT = 848 / 478
const LOOKS: Record<string, string> = { mono: 'grayscale(1) contrast(1.15)', warm: 'sepia(.32) saturate(1.3) contrast(1.04)', vivid: 'saturate(1.6) contrast(1.12)' }

/** Plays the raw video and applies the edit plan live. Every change to the plan shows at once. */
export function PlanPlayer({ clip, plan, view, ref, onTime, onPlaying, muted = false, rate: base = 1, className = '' }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const pan = useRef<HTMLDivElement>(null)
  const boxes = useRef<(HTMLDivElement | null)[]>([])
  const at = useRef(0) // index of the clip being played
  const live = useRef({ plan, view, clip, onTime })
  live.current = { plan, view, clip, onTime }
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const music = !!plan?.ops.some((o) => o.op === 'music')

  useImperativeHandle(ref, () => {
    const seek = (to: number) => {
      const v = video.current
      if (!v) return
      v.currentTime = Math.max(0, Math.min(clip.track.duration - 0.05, to))
      const i = plan ? clipsOf(plan).findIndex((c) => to >= c.start && to < c.end) : -1
      at.current = i
    }
    const play = () => {
      const v = video.current
      if (!v) return
      const clips = plan ? clipsOf(plan) : []
      const c = clips[at.current]
      if (clips.length && (!c || v.currentTime < c.start - 0.1 || v.currentTime > c.end - 0.1)) {
        // Start of the reel, unless the playhead already sits inside a clip.
        const inside = clips.findIndex((k) => v.currentTime >= k.start && v.currentTime < k.end - 0.1)
        at.current = c && v.currentTime > c.end - 0.1 && clips[at.current + 1] ? at.current + 1 : Math.max(0, inside)
        if (inside < 0 || at.current !== inside) v.currentTime = clips[at.current].start
      } else if (!clips.length && v.currentTime > clip.track.duration - 0.2) v.currentTime = 0
      void v.play().catch(() => {})
    }
    return { seek, play, pause: () => video.current?.pause(), toggle: () => (video.current?.paused ? play() : video.current?.pause()) }
  }, [plan, clip])

  // If an edit removes the clip under the playhead, carry on from a valid one.
  useEffect(() => {
    if (plan && at.current >= clipsOf(plan).length) at.current = -1
  }, [plan])

  useEffect(() => {
    onPlaying?.(playing)
    if (playing && music && !muted) startBeat(); else stopBeat()
    return stopBeat
  }, [playing, music, muted])

  useEffect(() => {
    let raf = 0, last = -1
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const v = video.current, f = frame.current, { plan, view, clip, onTime } = live.current
      if (!v || !f || !pan.current) return
      const now = v.currentTime
      if (plan && !v.paused && !v.seeking) {
        const clips = clipsOf(plan)
        if (!clips.length) v.pause()
        else {
          const c = clips[at.current] ?? clips[(at.current = 0)]
          if (now >= c.end - 0.03 || now < c.start - 0.25) {
            const ended = now >= c.end - 0.03
            if (ended && at.current >= clips.length - 1) { v.pause(); at.current = 0; v.currentTime = clips[0].start }
            else { if (ended) at.current++; v.currentTime = clips[at.current].start }
          }
        }
      }
      const rate = plan ? speedAt(plan, now) : base
      if (v.playbackRate !== rate) v.playbackRate = rate

      const bw = f.clientWidth, bh = f.clientHeight
      const zoom = view === 'reel' ? plan?.ops.find((o) => o.op === 'zoom' && now >= o.start! && now < o.end!) : undefined
      const ease = zoom ? Math.min(1, (now - zoom.start!) / 0.35, (zoom.end! - now) / 0.35) : 0
      const scale = 1 + ((zoom?.scale ?? 1) - 1) * Math.max(0, ease)
      const vh = bh * scale, vw = vh * ASPECT
      const wide = actionCentre(clip, now), close = zoom ? actionCentre(clip, now, zoom.trackId) : wide
      const cx = view === 'reel' ? wide + (close - wide) * Math.max(0, ease) : 0.5
      const x = Math.min(0, Math.max(bw - vw, bw / 2 - cx * vw)), y = (bh - vh) * 0.55
      pan.current.style.cssText = `position:absolute;width:${vw}px;height:${vh}px;transform:translate3d(${x}px,${y}px,0)`

      clip.track.tracks.forEach((tr, i) => {
        const el = boxes.current[i], b = view === 'source' ? boxAt(tr, now) : null
        if (!el) return
        el.style.opacity = b ? '1' : '0'
        if (b) el.style.cssText += `;left:${b.x * 100}%;top:${b.y * 100}%;width:${b.w * 100}%;height:${b.h * 100}%`
      })
      if (Math.abs(now - last) > 0.05) { last = now; setT(now); onTime?.(now) }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const picture = (
    <div ref={frame} className="absolute inset-0 overflow-hidden bg-black">
      <div ref={pan}>
        <video
          ref={video} src={clip.src} playsInline muted={muted} preload="auto"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          className="h-full w-full" style={{ transform: clip.mirror ? 'scaleX(-1)' : undefined, filter: LOOKS[plan?.ops.find((o) => o.op === 'filter')?.look ?? ''] }}
        />
        {view === 'source' && clip.track.tracks.map((tr, i) => (
          <div key={tr.id} ref={(el) => { boxes.current[i] = el }} className={`absolute rounded-[3px] border-2 ${tr.team === 'home' ? 'border-lime' : 'border-pink'}`}>
            <span className={`absolute -top-4 -left-0.5 rounded-t-[3px] px-1 font-cond text-[11px] leading-4 font-semibold text-ink ${tr.team === 'home' ? 'bg-lime' : 'bg-pink'}`}>{tr.label}</span>
          </div>
        ))}
      </div>
    </div>
  )

  if (view === 'source') return <div className={`relative overflow-hidden ${className}`} style={{ aspectRatio: ASPECT }}>{picture}</div>
  return <ReelFrame plan={plan} t={t} slow={plan ? speedAt(plan, t) < 1 : false} className={className}>{picture}</ReelFrame>
}

/** The broadcast layout. Sizes are in cqw so it looks the same at any size. */
function ReelFrame({ plan, t, slow, className, children }: { plan: EditPlan | null; t: number; slow: boolean; className: string; children: React.ReactNode }) {
  const get = (kind: Op['kind']) =>
    plan?.ops.find((o) => o.kind === kind && (kind === 'clock' || ((o.start == null || t >= o.start) && (o.end == null || t < o.end))))
  const board = get('scoreboard'), clock = get('clock'), stat = get('stat_card'), mark = get('watermark')
  const run = clock ? Math.max(0, Math.min(clock.end!, t) - clock.start!) : 0
  return (
    <div className={`reel relative aspect-[9/16] overflow-hidden bg-night ${className}`}>
      <div className="flex h-full flex-col items-center justify-center gap-[4cqw] font-cond uppercase">
        {board && (
          <div className="w-[62cqw]">
            <div className="flex items-center justify-between pb-[1cqw] text-[4.2cqw] font-semibold text-amber">
              <span className="truncate">{board.props!.title}</span>
            </div>
            {(['home', 'away'] as const).map((side) => (
              <div key={side} className="mb-[.5cqw] flex h-[8.4cqw] items-stretch bg-white/8 text-[6cqw] leading-none font-bold">
                <i className={`w-[1.4cqw] ${side === 'home' ? 'bg-lime' : 'bg-pink'}`} />
                <span className="flex flex-1 items-center pl-[2.4cqw]">{side}</span>
                <span className={`grid w-[12cqw] place-items-center text-ink ${side === 'home' ? 'bg-lime' : 'bg-pink'}`}>{board.props![side]}</span>
              </div>
            ))}
          </div>
        )}
        <div className="relative aspect-square w-[94cqw] overflow-hidden rounded-[3cqw] border-[.7cqw] border-lime" style={{ borderRightColor: 'var(--color-pink)', borderBottomColor: 'var(--color-pink)' }}>
          {children}
          {stat && (
            <div className="rise absolute top-[4cqw] left-[4cqw] border-l-[1cqw] border-amber bg-night/85 px-[3cqw] py-[2cqw]">
              <div className="text-[3.4cqw] leading-none font-semibold text-amber">{stat.props!.title}</div>
              <div className="pt-[1cqw] text-[9cqw] leading-none font-bold">{stat.props!.value} <small className="text-[4cqw]">{stat.props!.unit}</small></div>
            </div>
          )}
          {slow && <div className="absolute right-[4cqw] bottom-[4cqw] bg-amber px-[2cqw] py-[.6cqw] text-[4cqw] leading-tight font-bold text-ink">Slow-mo</div>}
        </div>
        {clock && (
          <div className="flex items-center gap-[2cqw] border-l-[1cqw] border-amber bg-white/8 px-[3cqw] py-[1.2cqw] text-[5cqw] leading-none font-bold">
            <span className="text-[3.6cqw] font-semibold text-white/70">Rally</span>
            <span className="tabular-nums">0:{run.toFixed(1).padStart(4, '0')}</span>
          </div>
        )}
        {mark && <div className="text-[4cqw] font-semibold">{mark.props!.text}</div>}
      </div>
    </div>
  )
}
