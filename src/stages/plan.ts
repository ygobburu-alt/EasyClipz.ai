import { clipsOf, outputLength, type EditPlan, type Op, type OverlayKind, type Project, type Rule } from '../contracts'
import type { ClipId } from '../fixtures'

export const secs = (n: number) => `${n.toFixed(1)} s`
export const OVERLAY_NAMES: Record<OverlayKind, string> = {
  scoreboard: 'Scoreboard', clock: 'Rally clock', stat_card: 'Stat card', title: 'Title', label: 'Label', watermark: 'Watermark',
}
const round = (n: number) => Math.round(n * 10) / 10

const overlay = (kind: OverlayKind, reason: string, extra: Partial<Op> = {}): Op =>
  ({ id: `o_${kind}`, op: 'overlay', kind, reason, source: 'sample', ...extra })

/** The scripted planner: a fixed plan per sample clip, before rules are enforced. */
export function draftPlan(videoId: string, clip: ClipId): EditPlan {
  const b = clip === 'b'
  const ops: Op[] = [
    b
      ? { id: 'c_hook', op: 'clip', start: 14.1, end: 15.2, eventId: 'e_smash', reason: 'Opens on the jump smash', source: 'sample' }
      : { id: 'c_hook', op: 'clip', start: 9.6, end: 10.8, eventId: 'e_lunge', reason: 'Opens on the full-stretch lunge', source: 'sample' },
    { id: 'c_rally', op: 'clip', start: 3.4, end: 18.4, eventId: 'e_rally', reason: 'The whole rally, serve to last shot', source: 'sample' },
    { id: 'c_cheer', op: 'clip', start: 18.7, end: 20.5, eventId: 'e_cheer', reason: 'Ends on the applause', source: 'sample' },
    b
      ? { id: 'f_slow', op: 'speed', start: 10.9, end: 13.7, factor: 0.5, eventId: 'e_sprint1', reason: 'The sprint across the far court', source: 'sample' }
      : { id: 'f_slow', op: 'speed', start: 14.2, end: 17.7, factor: 0.5, eventId: 'e_sprint2', reason: 'The smash, and the sprint to reach it', source: 'sample' },
    { id: 'f_zoom', op: 'zoom', start: b ? 10.9 : 15, end: b ? 12.6 : 17, scale: 1.35, trackId: 'maroon', reason: 'Follows the sprinting player', source: 'sample' },
    { id: 'f_frame', op: 'reframe', mode: 'follow_action', reason: 'Keeps the players in a portrait frame', source: 'sample' },
    overlay('scoreboard', 'Your brief asks for it', { props: { title: 'RAW PICKLEBALL BLR', home: b ? 9 : 8, away: b ? 6 : 5 } }),
    overlay('clock', 'Counts the rally as it runs', { start: 3.4, end: 18.4 }),
    overlay('stat_card', 'Sums up the rally near its end', { start: 15, end: 18.4, props: { title: 'RALLY LENGTH', value: '15.0', unit: 'SEC' } }),
    overlay('watermark', 'Your handle, on every reel', { props: { text: '@raw.pickleball.rallies' } }),
  ]
  return { id: `plan_${videoId}`, videoId, author: 'sample', output: { aspect: '9:16', maxDurationS: 30 }, ops, appliedRules: [] }
}

/** Deterministic rule enforcement. Returns the plan and a line for each rule that changed something. */
export function applyRules(plan: EditPlan, rules: Rule[]): { plan: EditPlan; notes: string[] } {
  let ops = plan.ops.map((o) => ({ ...o }))
  const notes: string[] = []
  const applied: string[] = []
  for (const r of rules.filter((x) => x.status === 'accepted')) {
    applied.push(r.id)
    if (r.type === 'max_speed_duration') {
      for (const o of ops) {
        const len = o.op === 'speed' ? o.end! - o.start! : 0
        if (len > Number(r.value) + 0.01) {
          o.end = round(o.start! + Number(r.value))
          notes.push(`Slow-mo kept to ${secs(Number(r.value))}, not ${secs(len)}`)
        }
      }
    } else if (r.type === 'ban_overlay') {
      if (ops.some((o) => o.kind === r.value)) notes.push(`${OVERLAY_NAMES[r.value as OverlayKind]} left out`)
      ops = ops.filter((o) => o.kind !== r.value)
    } else if (r.type === 'max_output_duration') {
      const before = outputLength({ ...plan, ops })
      if (before > Number(r.value)) {
        ops = shorten({ ...plan, ops }, Number(r.value)).ops
        notes.push(`Cut to ${secs(outputLength({ ...plan, ops }))}, not ${secs(before)}`)
      }
    } else if (r.type === 'open_with') {
      const was = ops.find((o) => o.op === 'clip')
      if (was && was.eventId !== `e_${r.value}`) {
        ops = openWith({ ...plan, ops }, String(r.value)).ops
        notes.push(`Opens with the ${r.value}`)
      }
    }
  }
  return { plan: { ...plan, ops, appliedRules: applied }, notes }
}

const RANGES: Record<string, [number, number]> = { smash: [14.1, 15.2], lunge: [9.6, 10.8], cheer: [18.7, 20.5], rally: [3.4, 18.4] }
function openWith(plan: EditPlan, ev: string): EditPlan {
  const found = plan.ops.find((o) => o.op === 'clip' && o.eventId === `e_${ev}`)
  const first: Op = found
    ? { ...found, source: 'user' }
    : { id: 'c_hook', op: 'clip', start: RANGES[ev][0], end: RANGES[ev][1], eventId: `e_${ev}`, reason: `Opens with the ${ev === 'cheer' ? 'applause' : ev}`, source: 'user' }
  // The opening teaser is replaced; the main clips stay.
  return { ...plan, ops: [first, ...plan.ops.filter((o) => o !== found && o.id !== 'c_hook')] }
}

export function shorten(plan: EditPlan, target: number): EditPlan {
  let p: EditPlan = { ...plan, ops: plan.ops.map((o) => ({ ...o })) }
  for (const id of ['c_cheer', 'c_hook']) {
    if (outputLength(p) <= target || clipsOf(p).length < 2) break
    p = { ...p, ops: p.ops.filter((o) => o.id !== id) }
  }
  // Then trim the longest clip from the front, keeping how it ends.
  for (let i = 0; i < 300 && outputLength(p) > target; i++) {
    const c = clipsOf(p).sort((a, b) => b.end - b.start - (a.end - a.start))[0]
    if (!c || c.end - c.start <= 1) break
    c.start = round(c.start + 0.1)
    c.source = 'user'
  }
  return p
}

export interface Reply { plan: EditPlan; text: string; key?: string; prefer?: Pick<Rule, 'type' | 'value' | 'text' | 'source'> }
const without = (p: EditPlan, f: (o: Op) => boolean): EditPlan => ({ ...p, ops: p.ops.filter((o) => !f(o)) })
const OVERLAY_WORDS: [RegExp, OverlayKind][] = [
  [/score ?board|\bscore\b/, 'scoreboard'], [/clock|timer/, 'clock'], [/stat|card/, 'stat_card'], [/watermark|handle/, 'watermark'],
]
export const SUGGESTIONS = ['Shorter slow-mo', 'Remove the stat card', 'Open with the smash', 'Make it shorter', 'Warmer colours', 'Add music']

/** Matches a typed or spoken request against a small set of prepared edits. Null means "not understood". */
export function request(plan: EditPlan, raw: string, clip: ClipId): Reply | null {
  const t = raw.toLowerCase()
  const remove = /\b(no|remove|without|hide|delete|drop|never|don'?t|lose|stop)\b/.test(t)
  const lasting = /\b(never|always|from now on|every time)\b/.test(t)
  const slow = plan.ops.find((o) => o.op === 'speed')
  const draft = draftPlan(plan.videoId, clip)
  const add = (o: Op): EditPlan => ({ ...plan, ops: [...plan.ops, { ...o, source: 'user' }] })
  const board = (props: Record<string, string | number>): EditPlan => {
    const base = plan.ops.some((o) => o.kind === 'scoreboard') ? plan : add(draft.ops.find((o) => o.kind === 'scoreboard')!)
    return { ...base, ops: base.ops.map((o) => (o.kind === 'scoreboard' ? { ...o, source: 'user', props: { ...o.props, ...props } } : o)) }
  }

  const score = t.match(/(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})/)
  if (score && /score/.test(t)) return { plan: board({ home: +score[1], away: +score[2] }), text: `Score set to ${score[1]}–${score[2]}.`, key: 'score' }

  const club = raw.match(/\b(?:club|venue|team|title)(?: name)?(?: to| as| is|:)?\s+["“]?([A-Za-z0-9][\w &'.-]{1,24})/i)
  if (club && !remove) return { plan: board({ title: club[1].trim().toUpperCase() }), text: `“${club[1].trim()}” is on the scoreboard.`, key: 'title' }

  if (/slow/.test(t)) {
    if (remove) {
      return slow
        ? { plan: without(plan, (o) => o.op === 'speed'), text: 'Slow-mo removed.', key: 'f_slow' }
        : { plan, text: 'There is no slow-mo in this edit.' }
    }
    if (slow && /short|less|quick|under|tight/.test(t)) {
      const len = Math.min(Number(t.match(/(\d+(?:\.\d+)?)/)?.[1]) || 1.6, slow.end! - slow.start!)
      return {
        plan: { ...plan, ops: plan.ops.map((o) => (o === slow ? { ...o, end: round(o.start! + len), source: 'user' } : o)) },
        text: `Slow-mo is now ${secs(len)}.`, key: 'f_slow',
      }
    }
    if (slow) return { plan, text: 'Slow-mo is already on. Tap it on the timeline to adjust it.' }
    const d = draft.ops.find((o) => o.op === 'speed')!
    return { plan: add({ ...d, end: round(d.start! + 2) }), text: 'Slow-mo added on the sprint.', key: 'f_slow' }
  }
  if (/zoom|close.?up/.test(t)) {
    const has = plan.ops.some((o) => o.op === 'zoom')
    if (remove) return { plan: without(plan, (o) => o.op === 'zoom'), text: has ? 'Zoom removed.' : 'There is no zoom in this edit.', key: has ? 'f_zoom' : undefined }
    if (has) return { plan, text: 'There is already a zoom on the sprint.' }
    return { plan: add(draft.ops.find((o) => o.op === 'zoom')!), text: 'Zoom added on the sprint.', key: 'f_zoom' }
  }
  if (/music|beat|song/.test(t)) {
    const has = plan.ops.some((o) => o.op === 'music')
    if (remove) return { plan: without(plan, (o) => o.op === 'music'), text: has ? 'Music removed.' : 'There is no music in this edit.', key: has ? 'music' : undefined }
    if (has) return { plan, text: 'Music is already on.' }
    return { plan: add({ id: 'm_beat', op: 'music', trackRef: 'beat', reason: 'You asked for music', source: 'user' }), text: 'Added a beat under the court sound.', key: 'music' }
  }
  const look = /black|mono|b&w/.test(t) ? 'mono' : /warm|sunset|golden/.test(t) ? 'warm' : /vivid|pop|bright|punch/.test(t) ? 'vivid' : null
  if (look || (/filter|colou?r/.test(t) && remove)) {
    const base = without(plan, (o) => o.op === 'filter')
    if (!look || remove) return { plan: base, text: 'Back to the original colours.', key: 'look' }
    return {
      plan: { ...base, ops: [...base.ops, { id: 'f_look', op: 'filter', look, reason: 'You asked for this look', source: 'user' }] },
      text: { mono: 'Switched to black and white.', warm: 'Warmer colours applied.', vivid: 'Colours turned up.' }[look], key: 'look',
    }
  }
  const open = /(open|start|begin)/.test(t) && t.match(/smash|lunge|dive|stretch|serve|rally|applause|cheer|clap/)
  if (open) {
    const ev = /smash/.test(open[0]) ? 'smash' : /lunge|dive|stretch/.test(open[0]) ? 'lunge' : /app|cheer|clap/.test(open[0]) ? 'cheer' : 'rally'
    const name = ev === 'cheer' ? 'applause' : ev
    if (clipsOf(plan)[0]?.eventId === `e_${ev}`) return { plan, text: `It already opens with the ${name}.` }
    return { plan: openWith(plan, ev), text: `Now opens with the ${name}.`, key: 'open' }
  }
  for (const [re, kind] of OVERLAY_WORDS) {
    if (!re.test(t)) continue
    const has = plan.ops.some((o) => o.kind === kind), name = OVERLAY_NAMES[kind]
    if (remove) {
      return {
        plan: without(plan, (o) => o.kind === kind), text: has ? `${name} removed.` : `${name} is already off.`, key: has ? `o_${kind}` : undefined,
        prefer: lasting ? { type: 'ban_overlay', value: kind, text: `Leave out the ${name.toLowerCase()}`, source: 'user' } : undefined,
      }
    }
    if (has) return { plan, text: `${name} is already on.` }
    return { plan: add(draft.ops.find((o) => o.kind === kind)!), text: `${name} added.`, key: `o_${kind}` }
  }
  const n = Number(t.match(/(\d{1,2})\s*-?\s*(?:s\b|sec)/)?.[1])
  if (/short|tight|trim|quick/.test(t) || n) {
    const now = outputLength(plan), target = Math.max(5, n || Math.round(now * 0.65))
    if (now <= target) return { plan, text: `It is already ${secs(now)}, under ${target} seconds.` }
    const p = shorten(plan, target)
    return {
      plan: p, text: `Cut from ${secs(now)} to ${secs(outputLength(p))}.`, key: 'length',
      prefer: lasting ? { type: 'max_output_duration', value: target, text: `Keep reels under ${target} seconds`, source: 'user' } : undefined,
    }
  }
  if (/long|full|whole/.test(t)) {
    return { plan: { ...plan, ops: [...clipsOf(draft), ...plan.ops.filter((o) => o.op !== 'clip')] }, text: 'Every clip is back at full length.', key: 'length' }
  }
  return null
}

/** Builds the first plan for a video: the draft, then the instruction, then the project's rules. */
export function buildPlan(videoId: string, clip: ClipId, project: Pick<Project, 'rules'>, instruction: string) {
  const draft = draftPlan(videoId, clip)
  const asked = instruction ? request(draft, instruction, clip) : null
  const r = applyRules(asked?.plan ?? draft, project.rules)
  r.plan.ops = r.plan.ops.map((o) => ({ ...o, source: 'sample' as const }))
  return r
}
