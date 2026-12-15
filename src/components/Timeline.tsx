import { useRef, useState, type PointerEvent as PE, type Ref } from 'react'
import { clipsOf, type EditPlan, type Event, type Op } from '../contracts'
import { boxAt, type ClipMeta } from '../fixtures'
import { OVERLAY_NAMES } from '../stages/plan'

export type Selection = { kind: 'op'; id: string } | { kind: 'event'; id: string } | null
interface Props {
  clip: ClipMeta
  plan: EditPlan | null
  /** How many tracks have been filled in, 0 to 7. */
  built: number
  selected: Selection
  onSelect: (s: Selection) => void
  onSeek: (t: number) => void
  onTrim: (op: Op, start: number, end: number) => void
  playhead: Ref<HTMLDivElement>
}
const EVENT_STYLE: Record<Event['type'], string> = {
  rally: 'bg-amber/25 text-amber', sprint: 'bg-pink', lunge: 'bg-lime', smash: 'bg-lime', audio_peak: 'bg-sky',
}
const OVERLAY_SHORT: Record<string, string> = { scoreboard: 'Score', clock: 'Clock', stat_card: 'Stat', watermark: 'Handle' }
export const opName = (o: Op, plan: EditPlan) =>
  o.op === 'clip' ? `Clip ${clipsOf(plan).findIndex((c) => c.id === o.id) + 1}`
    : o.op === 'speed' ? 'Slow-mo' : o.op === 'zoom' ? 'Zoom' : o.op === 'reframe' ? 'Portrait framing'
      : o.op === 'filter' ? 'Colour look' : o.op === 'music' ? 'Music' : OVERLAY_NAMES[o.kind!]

export function Timeline({ clip, plan, built, selected, onSelect, onSeek, onTrim, playhead }: Props) {
  const D = clip.track.duration
  const lane = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; start: number; end: number } | null>(null)
  const pct = (t: number) => `${(t / D) * 100}%`
  const timeAt = (x: number) => {
    const r = lane.current!.getBoundingClientRect()
    return Math.max(0, Math.min(D, ((x - r.left) / r.width) * D))
  }

  const trim = (o: Op, edge: 'start' | 'end') => (e: PE) => {
    e.stopPropagation()
    e.preventDefault()
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    let now = { id: o.id, start: o.start!, end: o.end! }
    const grab = timeAt(e.clientX) - o[edge]!
    const move = (m: PointerEvent) => {
      const t = Math.round((timeAt(m.clientX) - grab) * 10) / 10
      now = edge === 'start' ? { ...now, start: Math.max(0, Math.min(now.end - 0.4, t)) } : { ...now, end: Math.min(D, Math.max(now.start + 0.4, t)) }
      setDrag(now)
      onSeek(edge === 'start' ? now.start : now.end - 0.05)
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      setDrag(null)
      if (now.start !== o.start || now.end !== o.end) onTrim(o, now.start, now.end)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const block = (o: Op, style: string, label: string) => {
    const r = drag?.id === o.id ? drag : { start: o.start ?? 0, end: o.end ?? D }
    const on = selected?.kind === 'op' && selected.id === o.id
    const trims = on && (o.op === 'clip' || o.op === 'speed' || o.op === 'zoom')
    return (
      <div
        key={o.id} className={`rise absolute inset-y-[3px] ${on ? 'z-10' : ''}`}
        style={{ left: pct(r.start), width: pct(r.end - r.start) }}
      >
        <button
          aria-label={`${opName(o, plan!)}, ${(r.end - r.start).toFixed(1)} seconds`} onClick={(e) => { e.stopPropagation(); onSelect({ kind: 'op', id: o.id }); onSeek(r.start) }}
          className={`block h-full w-full overflow-hidden rounded-[5px] px-1 text-left font-cond text-[12px] leading-none font-semibold whitespace-nowrap ${style} ${on ? 'ring-2 ring-white' : ''}`}
        >{drag?.id === o.id ? `${(r.end - r.start).toFixed(1)} s` : label}</button>
        {trims && (['start', 'end'] as const).map((edge) => (
          <div
            key={edge} role="slider" aria-label={`${edge} of ${label}`} aria-valuenow={r[edge]} onPointerDown={trim(o, edge)} onClick={(e) => e.stopPropagation()}
            className={`absolute -inset-y-1.5 w-6 cursor-ew-resize touch-none ${edge === 'start' ? '-left-4' : '-right-4'}`}
          ><i className={`absolute inset-y-1.5 w-1.5 rounded-full bg-white ${edge === 'start' ? 'right-1.5' : 'left-1.5'}`} /></div>
        ))}
      </div>
    )
  }

  const ops = plan?.ops ?? []
  const overlays = ops.filter((o) => o.op === 'overlay')
  const music = ops.find((o) => o.op === 'music')
  const rows: [string, string, React.ReactNode][] = [
    ['Video', 'h-11', (
      <div className="absolute inset-y-[3px] inset-x-0 overflow-hidden rounded-[5px]">
        <img src="media/strip.jpg" alt="" className="h-full w-full object-fill" style={{ transform: clip.mirror ? 'scaleX(-1)' : undefined }} />
      </div>
    )],
    ['Players', 'h-9', clip.track.tracks.map((tr, i) => (
      <svg key={tr.id} className="absolute inset-0 h-full w-full" viewBox="0 0 227 28" preserveAspectRatio="none">
        <path
          fill="none" strokeWidth="1.6" vectorEffect="non-scaling-stroke" className={tr.team === 'home' ? 'stroke-lime' : 'stroke-pink'} opacity={i % 2 ? 0.55 : 1}
          d={Array.from({ length: 114 }, (_, k) => boxAt(tr, k * 0.2)).map((b, k, a) => (b ? `${k && a[k - 1] ? 'L' : 'M'}${k * 2},${26 - (b.x + b.w / 2) * 24}` : '')).join('')}
        />
      </svg>
    ))],
    ['Events', 'h-8', clip.track.events.map((e) => (
      <button
        key={e.id} aria-label={e.label} onClick={(x) => { x.stopPropagation(); onSelect({ kind: 'event', id: e.id }); onSeek(e.start) }}
        className={`rise absolute rounded-[4px] ${e.type === 'rally' ? 'inset-y-[3px] px-1.5 text-left font-cond text-[12px] leading-none font-semibold' : 'bottom-[5px] h-[9px]'} ${EVENT_STYLE[e.type]} ${selected?.kind === 'event' && selected.id === e.id ? 'ring-2 ring-white' : ''}`}
        style={{ left: pct(e.start), width: pct(e.end - e.start) }}
      >{e.type === 'rally' && <span className="absolute top-[3px]">Rally</span>}</button>
    ))],
    ['Audio', 'h-9', (
      <>
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${clip.track.wave.length} 28`} preserveAspectRatio="none">
          {clip.track.wave.map((a, i) => <rect key={i} x={i + 0.15} width="0.7" y={14 - Math.max(0.6, a * 12)} height={Math.max(1.2, a * 24)} className="fill-sky" />)}
        </svg>
        {music && <button onClick={(e) => { e.stopPropagation(); onSelect({ kind: 'op', id: music.id }) }} className={`rise absolute inset-x-0 bottom-0.5 h-3 rounded-[4px] bg-violet px-1.5 text-left font-cond text-[11px] leading-3 font-semibold text-ink ${selected?.id === music.id ? 'ring-2 ring-white' : ''}`}>Beat</button>}
      </>
    )],
    ['Cuts', 'h-11', (plan ? clipsOf(plan) : []).map((o, i) => ({ o, i })).sort((a, b) => b.o.end - b.o.start - (a.o.end - a.o.start))
      .map(({ o, i }) => block(o, `${o.end - o.start > 8 ? 'bg-white' : 'bg-lime'} text-ink shadow-[0_0_0_2px_var(--color-night)]`, `${i + 1}`))],
    ['Effects', 'h-10', ops.filter((o) => o.op === 'zoom' || o.op === 'speed').map((o) =>
      (
        <div key={o.id} className={`pointer-events-none absolute inset-x-0 ${o.op === 'speed' ? 'top-0 h-[26px]' : 'bottom-0 h-[16px]'} [&_button]:pointer-events-auto [&_[role=slider]]:pointer-events-auto`}>{o.op === 'speed' ? block(o, 'bg-amber text-ink', 'Slow') : block(o, 'bg-violet text-ink', '')}</div>
      ))],
    ['Graphics', 'h-10', (
      <div className="absolute inset-y-[3px] inset-x-0 flex gap-1">
        {overlays.map((o) => (
          <button
            key={o.id} onClick={(e) => { e.stopPropagation(); onSelect({ kind: 'op', id: o.id }); if (o.kind === 'stat_card') onSeek(o.start! + 0.6) }}
            className={`rise flex-1 rounded-[5px] bg-sky/20 font-cond text-[12px] font-semibold text-sky ${selected?.id === o.id ? 'ring-2 ring-white' : ''}`}
          >{OVERLAY_SHORT[o.kind!]}</button>
        ))}
      </div>
    )],
  ]

  const scrub = (e: PE<HTMLDivElement>) => { if (e.buttons || e.type === 'pointerdown') onSeek(timeAt(e.clientX)) }
  return (
    <div className="flex select-none">
      <div className="w-14 shrink-0 pt-5">
        {rows.map(([name, h], i) => (
          <div key={name} className={`${h} flex items-center text-[11px] transition-colors ${i < built ? 'text-mute' : 'text-mute/40'}`}>{name}</div>
        ))}
      </div>
      <div ref={lane} className="relative min-w-0 flex-1">
        <div className="relative h-5 cursor-ew-resize touch-none" onPointerDown={scrub} onPointerMove={scrub}>
          {[0, 5, 10, 15, 20].map((s) => <span key={s} className="absolute text-[10px] text-mute tabular-nums" style={{ left: pct(s) }}>{s}s</span>)}
        </div>
        {rows.map(([name, h, body], i) => (
          <div key={name} className={`relative ${h} border-b border-line/60`} onClick={(e) => { onSelect(null); onSeek(timeAt(e.clientX)) }}>
            {i < built && <div className={i < 4 ? 'wipe absolute inset-0' : 'absolute inset-0'}>{body}</div>}
          </div>
        ))}
        <div ref={playhead} className="pointer-events-none absolute inset-y-0 left-0 z-20 w-px bg-white"><i className="absolute -left-[4px] top-3 size-[9px] rounded-full bg-white" /></div>
      </div>
    </div>
  )
}
