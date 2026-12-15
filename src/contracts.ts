// Data contracts from TECHNICAL_PRD.md section 4. Times are seconds of source video.

export type Source = 'model' | 'user' | 'annotated' | 'sample'
export type ProjectType = 'match_reel' | 'stream_clipper'
export type RuleStatus = 'proposed' | 'accepted' | 'rejected' | 'off'

export interface Rule {
  id: string
  type: 'max_speed_duration' | 'ban_overlay' | 'require_overlay' | 'max_output_duration' | 'open_with' | 'free_text'
  value: number | string
  text: string
  status: RuleStatus
  source: Source
  evidence: number
  createdFrom: string
}

export interface Project {
  id: string
  name: string
  type: ProjectType
  brief: string
  rules: Rule[]
  videos: string[]
  createdAt: string
}

export type EventType = 'rally' | 'sprint' | 'lunge' | 'smash' | 'audio_peak'
export interface Event {
  id: string
  type: EventType
  start: number
  end: number
  source: Source
  label: string
  trackId?: string
}

/** [t, x, y, w, h], box values are fractions of the frame. */
export type Box = [number, number, number, number, number]
export interface Track { id: string; label: string; team: 'home' | 'away'; boxes: Box[] }
export interface EventTrack { duration: number; fps: number; tracks: Track[]; events: Event[]; wave: number[] }

export const OPS = ['clip', 'order', 'speed', 'zoom', 'reframe', 'overlay', 'caption', 'filter', 'music', 'sfx'] as const
export type OpName = (typeof OPS)[number]
export type OverlayKind = 'scoreboard' | 'clock' | 'stat_card' | 'title' | 'label' | 'watermark'

export interface Op {
  id: string
  op: OpName
  source: Source
  reason: string
  start?: number
  end?: number
  eventId?: string
  factor?: number
  scale?: number
  trackId?: string
  mode?: 'follow_action' | 'follow_track' | 'centre'
  kind?: OverlayKind
  props?: Record<string, string | number>
  look?: string
  trackRef?: string
}

export interface EditPlan {
  id: string
  videoId: string
  author: Source
  output: { aspect: '9:16'; maxDurationS: number }
  ops: Op[]
  appliedRules: string[]
}

/** Returns a list of problems; empty means the plan is valid. */
export function checkPlan(p: EditPlan, duration: number): string[] {
  const bad: string[] = []
  const ids = new Set<string>()
  for (const o of p.ops) {
    if (ids.has(o.id)) bad.push(`${o.id}: duplicate id`)
    ids.add(o.id)
    if (!OPS.includes(o.op)) bad.push(`${o.id}: unknown operation ${o.op}`)
    if (o.op === 'clip' || o.op === 'speed' || o.op === 'zoom') {
      if (o.start == null || o.end == null) bad.push(`${o.id}: missing times`)
      else if (o.start < 0 || o.end > duration || o.end <= o.start) bad.push(`${o.id}: bad range ${o.start}-${o.end}`)
    }
    if (o.op === 'overlay' && !o.kind) bad.push(`${o.id}: overlay without kind`)
    if (!o.reason) bad.push(`${o.id}: no reason`)
  }
  return bad
}

export type ClipOp = Op & { start: number; end: number }
export const clipsOf = (p: EditPlan) => p.ops.filter((o) => o.op === 'clip') as ClipOp[]
export const speedAt = (p: EditPlan, t: number) =>
  p.ops.find((o) => o.op === 'speed' && t >= o.start! && t < o.end!)?.factor ?? 1

/** Length of the finished reel, counting slow motion. */
export function outputLength(p: EditPlan): number {
  let total = 0
  for (const c of clipsOf(p)) {
    total += c.end - c.start
    for (const s of p.ops.filter((o) => o.op === 'speed')) {
      const overlap = Math.min(c.end, s.end!) - Math.max(c.start, s.start!)
      if (overlap > 0) total += overlap / s.factor! - overlap
    }
  }
  return total
}
