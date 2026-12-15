import type { Event, EventTrack, Project, Track } from '../contracts'
import perception from './perception.json'

// Player boxes were detected once on a PC from raw.mp4 and bundled.
// Event times were set by eye against the same clip.
const P = perception as unknown as { fps: number; wave: number[]; tracks: Record<string, Track['boxes']> }

export const DURATION = 22.66
// Lift the peaks out of the steady court noise so hits and applause are visible.
const FLOOR = [...P.wave].sort((a, b) => a - b)[Math.floor(P.wave.length * 0.3)]
const WAVE = P.wave.map((a) => Math.min(1, 0.06 + Math.max(0, (a - FLOOR) / (1 - FLOOR)) * 0.94))
const TRACKS: Track[] = [
  { id: 'white', label: 'White', team: 'home', boxes: P.tracks.white },
  { id: 'navy', label: 'Navy', team: 'home', boxes: P.tracks.navy },
  { id: 'maroon', label: 'Maroon', team: 'away', boxes: P.tracks.maroon },
  { id: 'teal', label: 'Teal', team: 'away', boxes: P.tracks.teal },
]
const EVENTS: Event[] = [
  { id: 'e_rally', type: 'rally', start: 3.4, end: 18.4, source: 'annotated', label: 'Rally' },
  { id: 'e_lunge', type: 'lunge', start: 9.6, end: 10.8, source: 'annotated', label: 'Full-stretch lunge', trackId: 'white' },
  { id: 'e_sprint1', type: 'sprint', start: 10.9, end: 12.4, source: 'annotated', label: 'Sprint across', trackId: 'maroon' },
  { id: 'e_smash', type: 'smash', start: 14.1, end: 15.2, source: 'annotated', label: 'Jump smash', trackId: 'white' },
  { id: 'e_sprint2', type: 'sprint', start: 15.3, end: 16.9, source: 'annotated', label: 'Sprint back', trackId: 'maroon' },
  { id: 'e_cheer', type: 'audio_peak', start: 18.7, end: 20.5, source: 'annotated', label: 'Applause' },
]

export type ClipId = 'a' | 'b'
export interface ClipMeta { id: ClipId; src: string; mirror: boolean; name: string; court: string; track: EventTrack }
const track = (tracks: Track[]): EventTrack => ({ duration: DURATION, fps: 30, tracks, events: EVENTS, wave: WAVE })

// Only one raw clip exists, so the second match is the same footage mirrored.
export const CLIPS: Record<ClipId, ClipMeta> = {
  a: { id: 'a', src: 'media/raw.mp4', mirror: false, name: 'Evening doubles', court: 'Court 2', track: track(TRACKS) },
  b: {
    id: 'b', src: 'media/raw.mp4', mirror: true, name: 'Second game', court: 'Court 1',
    track: track(TRACKS.map((t) => ({ ...t, boxes: t.boxes.map(([s, x, y, w, h]) => [s, 1 - x - w, y, w, h]) }))),
  },
}

/** Box of one player at time t, or null when they are out of frame. */
export function boxAt(tr: Track, t: number) {
  const b = tr.boxes
  if (!b.length || t < b[0][0] - 0.1 || t > b[b.length - 1][0] + 0.15) return null
  let lo = 0, hi = b.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m][0] <= t) lo = m; else hi = m }
  const A = b[lo], B = b[hi]
  if (B[0] - A[0] > 1) return null
  const k = B[0] === A[0] ? 0 : Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0])))
  const l = (i: number) => A[i] + (B[i] - A[i]) * k
  return { x: l(1), y: l(2), w: l(3), h: l(4) }
}

/** Smoothed horizontal centre of the action, used to reframe landscape to portrait. */
export function actionCentre(clip: ClipMeta, t: number, follow?: string) {
  let sum = 0, n = 0
  for (let d = -0.8; d <= 0.81; d += 0.2) {
    for (const tr of clip.track.tracks) {
      if (follow ? tr.id !== follow : tr.id === 'navy') continue
      const b = boxAt(tr, t + d)
      if (b) { sum += b.x + b.w / 2; n++ }
    }
  }
  return n ? sum / n : 0.5
}

export const SCRIPTED_INSTRUCTION = '30-second reel, slow-mo on the sprint, scoreboard on top'
export const SCRIPTED_BRIEF = 'Broadcast style. Scoreboard on top, slow-mo on the big moments, under 30 seconds.'
export const STREAM_BRIEF = 'Short vertical clips with big captions. Best crowd moments first.'

export const SEED_PROJECTS: Project[] = [
  { id: 'p_match', name: 'Pickleball reels', type: 'match_reel', brief: SCRIPTED_BRIEF, rules: [], videos: [], createdAt: '2026-12-15T10:00:00Z' },
  { id: 'p_stream', name: 'Court 2 live clips', type: 'stream_clipper', brief: STREAM_BRIEF, rules: [], videos: [], createdAt: '2026-12-15T10:05:00Z' },
]

// ---- Stream clipper sample ----
export interface Short { id: string; start: number; end: number; readyAt: number; title: string; words: string[]; why: string[]; follow?: string }
export const SHORTS: Short[] = [
  { id: 's1', start: 4.4, end: 8.4, readyAt: 8.9, title: 'Nobody blinks first', words: ['Nobody', 'blinks', 'first'], why: ['Long exchange', 'Paddle hits'] },
  { id: 's2', start: 9.2, end: 12.8, readyAt: 13.2, title: 'How did that come back?', words: ['How', 'did that', 'come', 'back?'], why: ['Lunge', 'Chat burst'], follow: 'white' },
  { id: 's3', start: 13.8, end: 20.2, readyAt: 20.7, title: 'The point everyone clapped for', words: ['Smash', 'Sprint', 'Rally over', 'Applause'], why: ['Smash', 'Applause', 'Chat burst'] },
]
/** Most signals first. */
export const SHORT_RANK = ['s3', 's2', 's1']
export const CHAT: { t: number; who: string; text: string }[] = [
  { t: 1.2, who: 'Ravi', text: 'court 2 is up' }, { t: 4.2, who: 'Meera', text: 'good serve' },
  { t: 7.1, who: 'Dev', text: 'long one this' }, { t: 10.2, who: 'Ravi', text: 'NO WAY' },
  { t: 10.5, who: 'Anu', text: 'what a get!!' }, { t: 10.9, who: 'Dev', text: 'clip that' },
  { t: 11.3, who: 'Meera', text: '🔥🔥🔥' }, { t: 14.9, who: 'Anu', text: 'SMASH' },
  { t: 15.7, who: 'Ravi', text: 'he reached it??' }, { t: 18.9, who: 'Dev', text: '👏👏👏' },
  { t: 19.3, who: 'Meera', text: 'point of the night' }, { t: 19.6, who: 'Anu', text: '👏👏' },
]
