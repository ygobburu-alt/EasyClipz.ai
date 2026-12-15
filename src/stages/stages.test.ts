import { describe, expect, it } from 'vitest'
import { checkPlan, clipsOf, outputLength, type EditPlan, type Rule } from '../contracts'
import { CLIPS, DURATION, SCRIPTED_INSTRUCTION, SEED_PROJECTS, SHORTS, boxAt } from '../fixtures'
import { nextSuggestion } from './learn'
import { SUGGESTIONS, applyRules, buildPlan, draftPlan, request } from './plan'

const rule = (type: Rule['type'], value: Rule['value']): Rule =>
  ({ id: `r_${type}`, type, value, text: 'x', status: 'accepted', source: 'user', evidence: 1, createdFrom: 'v' })
const slow = (p: EditPlan) => { const s = p.ops.find((o) => o.op === 'speed')!; return s.end! - s.start! }

describe('fixtures', () => {
  it('sample plans are valid and under 30 seconds', () => {
    for (const c of ['a', 'b'] as const) {
      expect(checkPlan(draftPlan('v', c), DURATION)).toEqual([])
      expect(outputLength(draftPlan('v', c))).toBeLessThan(30)
    }
  })
  it('events, boxes and shorts stay inside the video', () => {
    for (const c of Object.values(CLIPS)) {
      for (const e of c.track.events) expect(e.start < e.end && e.end <= DURATION).toBe(true)
      for (const t of c.track.tracks) expect(boxAt(t, 10)).not.toBeNull()
    }
    for (const s of SHORTS) expect(s.end <= s.readyAt && s.readyAt < DURATION).toBe(true)
  })
})

it('learns two rules on video 1 and needs no corrections on video 2', () => {
  const project = SEED_PROJECTS[0]
  const first = buildPlan('v1', 'a', project, SCRIPTED_INSTRUCTION).plan
  expect(slow(first)).toBeCloseTo(3.5)
  let p = request(first, 'shorter slow-mo', 'a')!.plan
  const r1 = nextSuggestion(first, p, [])!
  expect(r1).toMatchObject({ type: 'max_speed_duration', value: 2 })
  p = request(p, 'remove the stat card', 'a')!.plan
  const rules = [rule(r1.type, r1.value)]
  const r2 = nextSuggestion(first, p, rules)!
  expect(r2).toMatchObject({ type: 'ban_overlay', value: 'stat_card' })
  rules.push(rule(r2.type, r2.value))
  expect(nextSuggestion(first, p, rules)).toBeNull()

  const second = buildPlan('v2', 'b', { rules }, '')
  expect(slow(second.plan)).toBeCloseTo(2)
  expect(second.plan.ops.some((o) => o.kind === 'stat_card')).toBe(false)
  expect(second.notes).toHaveLength(2)
})

describe('requests', () => {
  const p = draftPlan('v', 'a')
  const ask = (s: string) => request(p, s, 'a')
  it('understands every suggestion and keeps the plan valid', () => {
    for (const s of SUGGESTIONS) {
      const r = ask(s)
      expect(r?.key, s).toBeTruthy()
      expect(checkPlan(r!.plan, DURATION), s).toEqual([])
    }
  })
  it('handles common phrasings', () => {
    expect(ask('no slow-mo')!.plan.ops.some((o) => o.op === 'speed')).toBe(false)
    expect(outputLength(ask('make it 12 seconds')!.plan)).toBeLessThanOrEqual(12.1)
    expect(ask('score is 10-7')!.plan.ops.find((o) => o.kind === 'scoreboard')!.props).toMatchObject({ home: 10, away: 7 })
    expect(clipsOf(ask('start with the smash')!.plan)[0].eventId).toBe('e_smash')
    expect(ask('never show the stat card')!.prefer?.type).toBe('ban_overlay')
  })
  it('admits when it does not understand', () => expect(ask('make me a sandwich')).toBeNull())
})

it('every rule type is enforced, and a switched-off rule does nothing', () => {
  const p = draftPlan('v', 'a')
  expect(outputLength(applyRules(p, [rule('max_output_duration', 12)]).plan)).toBeLessThanOrEqual(12.1)
  expect(clipsOf(applyRules(p, [rule('open_with', 'smash')]).plan)[0].eventId).toBe('e_smash')
  expect(applyRules(p, [{ ...rule('ban_overlay', 'scoreboard'), status: 'off' }]).notes).toEqual([])
})
