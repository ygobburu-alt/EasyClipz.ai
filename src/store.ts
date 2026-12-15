import { useSyncExternalStore } from 'react'
import type { EditPlan, Project, ProjectType, Rule } from './contracts'
import { CLIPS, SEED_PROJECTS, type ClipId } from './fixtures'
import type { Candidate } from './stages/learn'

export interface Message { who: 'you' | 'app'; text: string }
export interface Video {
  id: string
  projectId: string
  name: string
  clip: ClipId | 'stream'
  status: 'new' | 'analysed' | 'edited' | 'rendered' | 'done'
  firstPlan: EditPlan | null
  plan: EditPlan | null
  notes: string[]
  corrections: string[]
  messages: Message[]
  shorts: string[]
  renderedKey?: string
}
interface State { projects: Project[]; videos: Record<string, Video> }

const KEY = 'easyclipz.v2'
const seed = (): State => ({ projects: structuredClone(SEED_PROJECTS), videos: {} })
function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Array.isArray(s.projects) && s.videos) return s
  } catch { /* first run or unreadable storage */ }
  return seed()
}

let state = load()
const listeners = new Set<() => void>()
function set(next: State) {
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private mode: keep going in memory */ }
  listeners.forEach((l) => l())
}
export const useStore = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
export const getState = () => state
const uid = (p: string) => p + Math.random().toString(36).slice(2, 8)

export const reset = () => set(seed())

export function addProject(name: string, type: ProjectType, brief: string) {
  const id = uid('p_')
  set({ ...state, projects: [{ id, name, type, brief, rules: [], videos: [], createdAt: new Date().toISOString() }, ...state.projects] })
  return id
}
export const patchProject = (id: string, f: (p: Project) => Project) =>
  set({ ...state, projects: state.projects.map((p) => (p.id === id ? f(p) : p)) })
export function deleteProject(id: string) {
  const videos = Object.fromEntries(Object.entries(state.videos).filter(([, v]) => v.projectId !== id))
  set({ projects: state.projects.filter((p) => p.id !== id), videos })
}

export function addVideo(projectId: string, clip: ClipId | 'stream', name?: string) {
  const id = uid('v_')
  const video: Video = {
    id, projectId, clip, name: name ?? (clip === 'stream' ? 'Court 2 live' : CLIPS[clip].name),
    status: 'new', firstPlan: null, plan: null, notes: [], corrections: [], messages: [], shorts: [],
  }
  set({
    projects: state.projects.map((p) => (p.id === projectId ? { ...p, videos: [...p.videos, id] } : p)),
    videos: { ...state.videos, [id]: video },
  })
  return id
}
export const patchVideo = (id: string, f: (v: Video) => Partial<Video>) =>
  state.videos[id] && set({ ...state, videos: { ...state.videos, [id]: { ...state.videos[id], ...f(state.videos[id]) } } })
export function deleteVideo(id: string) {
  const { [id]: _gone, ...videos } = state.videos
  set({ projects: state.projects.map((p) => ({ ...p, videos: p.videos.filter((v) => v !== id) })), videos })
}

export function answerRule(projectId: string, c: Candidate, status: Rule['status'], videoId: string) {
  const rule: Rule = { ...c, id: uid('r_'), status, evidence: 1, createdFrom: videoId }
  patchProject(projectId, (p) => ({ ...p, rules: [...p.rules, rule] }))
}
/** The clip to offer next, so a second recording is the second match. */
export const nextClip = (p: Project): ClipId =>
  p.videos.filter((v) => state.videos[v]?.clip !== 'stream').length % 2 ? 'b' : 'a'
export const planKey = (p: EditPlan) => JSON.stringify(p.ops)
