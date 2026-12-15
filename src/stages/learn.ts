import { clipsOf, outputLength, type EditPlan, type OverlayKind, type Rule } from '../contracts'
import { OVERLAY_NAMES } from './plan'

export type Candidate = Pick<Rule, 'type' | 'value' | 'text' | 'source'>

/** Compares the first plan with the corrected one and suggests rules. Nothing is trained. */
export function diff(first: EditPlan, final: EditPlan): Candidate[] {
  const out: Candidate[] = []
  const a = first.ops.find((o) => o.op === 'speed'), b = final.ops.find((o) => o.op === 'speed')
  if (a && b && b.end! - b.start! < a.end! - a.start! - 0.45) {
    const v = Math.max(0.5, Math.ceil((b.end! - b.start!) * 2 - 0.01) / 2)
    out.push({ type: 'max_speed_duration', value: v, text: `Keep slow-mo under ${v} ${v === 1 ? 'second' : 'seconds'}`, source: 'user' })
  }
  for (const o of first.ops) {
    if (o.op === 'overlay' && !final.ops.some((x) => x.kind === o.kind)) {
      out.push({ type: 'ban_overlay', value: o.kind!, text: `Leave out the ${OVERLAY_NAMES[o.kind as OverlayKind].toLowerCase()}`, source: 'user' })
    }
  }
  const f0 = clipsOf(first)[0], f1 = clipsOf(final)[0]
  if (f0 && f1 && f0.eventId !== f1.eventId && f1.source === 'user' && ['e_smash', 'e_lunge'].includes(f1.eventId ?? '')) {
    const ev = f1.eventId!.slice(2)
    out.push({ type: 'open_with', value: ev, text: `Open with the ${ev}`, source: 'user' })
  }
  const clipTime = (p: EditPlan) => clipsOf(p).reduce((s, c) => s + c.end - c.start, 0)
  if (clipsOf(final).length && clipTime(final) < clipTime(first) * 0.8) {
    const v = Math.ceil(outputLength(final))
    out.push({ type: 'max_output_duration', value: v, text: `Keep reels under ${v} seconds`, source: 'user' })
  }
  return out
}

export const sameRule = (r: Pick<Rule, 'type' | 'value'>, c: Pick<Rule, 'type' | 'value'>) =>
  r.type === c.type && (r.type !== 'ban_overlay' || r.value === c.value)

/** The first suggestion the project has not already answered. */
export const nextSuggestion = (first: EditPlan, final: EditPlan, rules: Rule[]) =>
  diff(first, final).find((c) => !rules.some((r) => sameRule(r, c))) ?? null
