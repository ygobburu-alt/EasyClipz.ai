import { useEffect, useRef, useState } from 'react'
import { clipsOf, outputLength, type EditPlan, type Op, type Project } from '../contracts'
import { MicInput } from '../components/MicInput'
import { PlanPlayer, type PlayerHandle } from '../components/PlanPlayer'
import { Timeline, opName, type Selection } from '../components/Timeline'
import { Bars, Header, Icon, IconButton, PlayIcon, Primary, Quiet, Sheet } from '../components/ui'
import { CLIPS, SCRIPTED_INSTRUCTION, type ClipId } from '../fixtures'
import { go } from '../router'
import { nextSuggestion, type Candidate } from '../stages/learn'
import { SUGGESTIONS, buildPlan, request, secs } from '../stages/plan'
import { answerRule, patchVideo, type Video } from '../store'

const BUILD_LINES = ['Reading the events', 'Reading the events', 'Reading the events', 'Reading the events', 'Choosing the cuts', 'Adding slow-mo and zoom', 'Placing the graphics']
const r1 = (n: number) => Math.round(n * 10) / 10

export function Editor({ video: v, project: p }: { video: Video; project: Project }) {
  const clip = CLIPS[v.clip as ClipId]
  const { plan } = v
  const player = useRef<PlayerHandle>(null)
  const head = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<'source' | 'reel'>(plan ? 'reel' : 'source')
  const [playing, setPlaying] = useState(false)
  const [selected, setSelected] = useState<Selection>(null)
  const [busy, setBusy] = useState<'think' | 'build' | null>(null)
  const [built, setBuilt] = useState(plan ? 7 : 0)
  const [history, setHistory] = useState<{ plan: EditPlan; corrections: string[] }[]>([])
  const [card, setCard] = useState<Candidate | null>(null)
  const [log, setLog] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const later = (ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)) }
  const rules = p.rules.filter((r) => r.status === 'accepted')
  const say = (...m: Video['messages']) => patchVideo(v.id, (x) => ({ messages: [...x.messages, ...m] }))

  const create = (instruction: string) => {
    if (busy) return
    if (instruction) say({ who: 'you', text: instruction })
    setBusy('think')
    later(1700, () => {
      const b = buildPlan(v.id, clip.id, p, instruction)
      const unknown = instruction && !request(b.plan, instruction, clip.id)
      patchVideo(v.id, () => ({ firstPlan: b.plan, plan: b.plan, notes: b.notes, status: 'edited', corrections: [] }))
      setBusy('build')
      setView('reel')
      ;[5, 6, 7].forEach((n, i) => later(250 + i * 750, () => setBuilt(n)))
      later(2500, () => {
        setBusy(null)
        player.current?.play()
        say({ who: 'app', text: `${unknown ? 'I could not match that request, so I followed your brief. ' : ''}${secs(outputLength(b.plan))} reel, ${clipsOf(b.plan).length} clips. Tap anything to see why it is there.` })
      })
    })
  }

  useEffect(() => {
    if (!plan) [1, 2, 3, 4].forEach((n, i) => later(150 + i * 260, () => setBuilt((b) => Math.max(b, n))))
    // A project that has learned rules starts on its own.
    if (!plan && rules.length) later(1500, () => create(''))
    return () => { timers.current.forEach(clearTimeout); timers.current = [] }
  }, [])

  // Offer a rule shortly after the last correction, once the user has stopped adjusting.
  useEffect(() => {
    setCard((c) => (c && v.firstPlan && plan && nextSuggestion(v.firstPlan, plan, p.rules)?.type !== c.type ? null : c))
    if (!plan || !v.firstPlan || !v.corrections.length) return
    const id = setTimeout(() => setCard((c) => c ?? nextSuggestion(v.firstPlan!, plan, p.rules)), 1300)
    return () => clearTimeout(id)
  }, [plan, p.rules])

  const change = (next: EditPlan, key: string) => {
    if (!plan) return
    setHistory((h) => [...h, { plan, corrections: v.corrections }])
    patchVideo(v.id, (x) => ({ plan: next, status: 'edited', corrections: x.corrections.includes(key) ? x.corrections : [...x.corrections, key] }))
  }
  const undo = () => {
    const last = history[history.length - 1]
    if (!last) return
    patchVideo(v.id, () => ({ plan: last.plan, corrections: last.corrections, status: 'edited' }))
    setHistory((h) => h.slice(0, -1))
    setSelected(null)
  }
  const patchOp = (id: string, f: Partial<Op>) => plan && change({ ...plan, ops: plan.ops.map((o) => (o.id === id ? { ...o, ...f, source: 'user' } : o)) }, id)
  const remove = (id: string) => { if (plan) { change({ ...plan, ops: plan.ops.filter((o) => o.id !== id) }, id); setSelected(null) } }
  const shift = (id: string, by: number) => {
    if (!plan) return
    const clips = clipsOf(plan), i = clips.findIndex((c) => c.id === id), j = i + by
    if (!clips[j]) return
    const moved = [...clips]
    ;[moved[i], moved[j]] = [{ ...moved[j] }, { ...moved[i], source: 'user' }]
    change({ ...plan, ops: [...moved, ...plan.ops.filter((o) => o.op !== 'clip')] }, 'order')
  }

  const send = (text: string) => {
    setSelected(null)
    if (!plan) return create(text)
    if (/^\s*undo\b/i.test(text)) { say({ who: 'you', text }, { who: 'app', text: history.length ? 'Undone.' : 'Nothing to undo yet.' }); return undo() }
    say({ who: 'you', text })
    setBusy('think')
    later(900, () => {
      setBusy(null)
      const r = request(plan, text, clip.id)
      if (!r) return say({ who: 'app', text: 'I can’t do that one yet. Try one of the suggestions below.' })
      if (r.key) change(r.plan, r.key)
      say({ who: 'app', text: r.text })
      if (r.prefer && !p.rules.some((x) => x.type === r.prefer!.type && x.value === r.prefer!.value && x.status === 'accepted')) setCard(r.prefer)
    })
  }

  const seek = (t: number) => { player.current?.pause(); player.current?.seek(t) }
  const op = selected?.kind === 'op' ? plan?.ops.find((o) => o.id === selected.id) : undefined
  const event = selected?.kind === 'event' ? clip.track.events.find((e) => e.id === selected.id) : undefined
  const lastMsg = v.messages[v.messages.length - 1]
  const line = busy === 'think' ? (plan ? 'Working on it' : rules.length && !v.messages.length ? 'Using your brief and learned rules' : 'Planning your edit') : busy === 'build' ? BUILD_LINES[built - 1] : null
  const chips = SUGGESTIONS.filter((s) => {
    const r = plan && request(plan, s, clip.id)
    return r && r.key
  })

  return (
    <div className="relative flex h-full flex-col">
      <Header
        title={v.name} onBack={() => go(`/p/${p.id}`)}
        right={<>
          <IconButton icon="undo" label="Undo" disabled={!history.length} onClick={undo} />
          <button disabled={!plan || !!busy || !clipsOf(plan).length} onClick={() => go(`/v/${v.id}/reel`)} className="mr-2 ml-1 h-10 rounded-full bg-lime px-5 text-[15px] font-semibold text-ink disabled:opacity-30">Finish</button>
        </>}
      />

      <div className={`relative flex min-h-[200px] shrink-0 items-center justify-center bg-black ${v.notes.length ? 'h-[27%]' : 'h-[32%]'}`}>
        <PlanPlayer
          key={view} ref={player} clip={clip} plan={plan} view={view} onPlaying={setPlaying} className={view === 'reel' ? 'h-full' : 'w-full max-h-full'}
          onTime={(t) => { if (head.current) head.current.style.left = `${(t / clip.track.duration) * 100}%` }}
        />
        <button aria-label={playing ? 'Pause' : 'Play'} onClick={() => player.current?.toggle()} className="absolute bottom-3 left-3 grid size-12 place-items-center rounded-full bg-night/85"><PlayIcon playing={playing} className="size-6" /></button>
        {plan && (
          <button onClick={() => { setPlaying(false); setView(view === 'reel' ? 'source' : 'reel') }} className="absolute right-3 bottom-3 h-12 rounded-full bg-night/85 px-4 text-[14px] font-medium">{view === 'reel' ? 'Show players' : 'Show reel'}</button>
        )}
        {plan && <span className="absolute top-3 right-3 text-[14px] text-white/80 tabular-nums">{secs(outputLength(plan))}</span>}
      </div>

      {v.notes.length > 0 && !busy && (
        <div className="rise shrink-0 bg-lime px-4 py-2 text-ink">
          <div className="text-[15px] font-semibold">{v.notes.length} {v.notes.length === 1 ? 'rule' : 'rules'} applied</div>
          <div className="text-[14px] leading-snug">{v.notes.join('. ')}.</div>
        </div>
      )}

      <div className="scroll min-h-0 flex-1 pt-1 pr-5 pl-3">
        <Timeline
          clip={clip} plan={plan} built={built} selected={selected} onSelect={setSelected} onSeek={seek} playhead={head}
          onTrim={(o, start, end) => patchOp(o.id, { start: r1(start), end: r1(end) })}
        />
      </div>

      <div className="shrink-0 px-4 pt-2 pb-5">
        {op && plan ? (
          <OpPanel key={op.id} op={op} plan={plan} onPatch={(f) => patchOp(op.id, f)} onRemove={() => remove(op.id)} onShift={(by) => shift(op.id, by)} onClose={() => setSelected(null)} />
        ) : event ? (
          <div className="rise flex min-h-[104px] items-center gap-2">
            <div className="flex-1"><div className="text-[17px] font-semibold">{event.label}</div><div className="text-[15px] text-mute tabular-nums">{secs(event.end - event.start)}, from {secs(event.start)}</div></div>
            <IconButton icon="close" label="Close" onClick={() => setSelected(null)} />
          </div>
        ) : (
          <>
            <button onClick={() => setLog(true)} disabled={!v.messages.length} className="flex min-h-8 w-full items-center gap-3 pb-2 text-left text-[15px]" aria-live="polite">
              {line ? <><span className="text-lime"><Bars /></span>{line}</> : lastMsg ? <span className="line-clamp-2">{lastMsg.text}</span> : rules.length ? '' : 'How do you want this one?'}
            </button>
            <div className="rail -mx-4 mb-1 flex gap-2 px-4 py-1">
              {plan
                ? chips.map((s) => <button key={s} disabled={!!busy} onClick={() => send(s)} className="h-10 shrink-0 rounded-full px-4 text-[14px] font-medium ring-1 ring-line disabled:opacity-40">{s}</button>)
                : <button disabled={!!busy || (!!rules.length && !v.messages.length)} onClick={() => create('')} className="h-10 shrink-0 rounded-full px-4 text-[14px] font-medium ring-1 ring-line disabled:opacity-40">Just follow my brief</button>}
            </div>
            <MicInput placeholder={plan ? 'Change something' : 'Say how you want it'} spoken={plan ? 'Shorter slow-mo please' : SCRIPTED_INSTRUCTION} disabled={!!busy} onSend={send} />
          </>
        )}
      </div>

      {card && (
        <Sheet onClose={() => setCard(null)}>
          <p className="text-[15px] text-mute">You changed this. Do it every time?</p>
          <p className="mt-1 mb-5 text-[24px] leading-tight font-semibold">{card.text}</p>
          <div className="flex gap-3">
            <Quiet className="flex-1 bg-line!" onClick={() => { answerRule(p.id, card, 'rejected', v.id); setCard(null) }}>Just this once</Quiet>
            <Primary className="flex-1" onClick={() => { answerRule(p.id, card, 'accepted', v.id); say({ who: 'app', text: `Saved to ${p.name}: ${card.text.toLowerCase()}.` }); setCard(null); setSelected(null) }}><Icon name="check" />Remember</Primary>
          </div>
        </Sheet>
      )}
      {log && (
        <Sheet onClose={() => setLog(false)}>
          <div className="scroll flex max-h-[50vh] flex-col gap-3">
            {v.messages.map((m, i) => <p key={i} className={`max-w-[85%] text-[16px] ${m.who === 'you' ? 'self-end rounded-2xl bg-lime px-4 py-2 text-ink' : ''}`}>{m.text}</p>)}
          </div>
        </Sheet>
      )}
    </div>
  )
}

function OpPanel({ op, plan, onPatch, onRemove, onShift, onClose }: { op: Op; plan: EditPlan; onPatch: (f: Partial<Op>) => void; onRemove: () => void; onShift: (by: number) => void; onClose: () => void }) {
  const timed = op.op === 'clip' || op.op === 'speed' || op.op === 'zoom'
  const len = timed ? op.end! - op.start! : 0
  const clips = clipsOf(plan), i = clips.findIndex((c) => c.id === op.id)
  const step = (by: number) => onPatch({ end: r1(Math.min(22.6, Math.max(op.start! + 0.5, op.end! + by))) })
  return (
    <div className="rise min-h-[104px]">
      <div className="flex items-start">
        <div className="min-w-0 flex-1 pt-1">
          <div className="text-[17px] font-semibold">{opName(op, plan)}{op.source === 'user' && <span className="ml-2 text-[13px] font-medium text-lime">Edited by you</span>}</div>
          <div className="text-[15px] text-mute">{op.reason}</div>
        </div>
        <IconButton icon="close" label="Close" onClick={onClose} />
      </div>
      <div className="mt-2 flex items-center gap-2">
        {timed && (
          <div className="flex items-center rounded-full bg-panel">
            <IconButton icon="minus" label="Shorter" disabled={len <= 0.5} onClick={() => step(-0.5)} />
            <span className="w-13 text-center text-[16px] font-medium tabular-nums">{secs(len)}</span>
            <IconButton icon="plus" label="Longer" onClick={() => step(0.5)} />
          </div>
        )}
        {op.op === 'clip' && clips.length > 1 && (
          <div className="flex rounded-full bg-panel">
            <IconButton icon="left" label="Move earlier" disabled={i === 0} onClick={() => onShift(-1)} />
            <IconButton icon="right" label="Move later" disabled={i === clips.length - 1} onClick={() => onShift(1)} />
          </div>
        )}
        {op.kind === 'scoreboard' && (['home', 'away'] as const).map((s) => (
          <button key={s} aria-label={`Add a point to ${s}`} onClick={() => onPatch({ props: { ...op.props, [s]: (Number(op.props![s]) + 1) % 22 } })} className="flex h-11 items-center gap-2 rounded-full bg-panel px-4 text-[15px] capitalize">{s}<b className="tabular-nums">{op.props![s]}</b><Icon name="plus" className="size-4 text-mute" /></button>
        ))}
        <span className="flex-1" />
        <button onClick={onRemove} className="flex h-11 items-center gap-2 rounded-full px-3 text-[15px] font-medium text-pink"><Icon name="trash" className="size-4" />Remove</button>
      </div>
    </div>
  )
}
