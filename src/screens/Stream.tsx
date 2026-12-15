import { useEffect, useRef, useState } from 'react'
import type { Project } from '../contracts'
import { Header, Icon, IconButton, PlayIcon, Primary } from '../components/ui'
import { CHAT, CLIPS, DURATION, SHORTS, SHORT_RANK, actionCentre, type Short } from '../fixtures'
import { go, swap } from '../router'
import { share } from '../stages/publish'
import { addVideo, patchVideo, type Video } from '../store'

export function Connect({ project }: { project: Project }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const connect = () => {
    setBusy(true)
    timer.current = setTimeout(() => swap(`/v/${addVideo(project.id, 'stream')}/live`), 1400)
  }
  return (
    <div className="flex h-full flex-col">
      <Header title="Connect a stream" onBack={() => go(`/p/${project.id}`)} />
      <form className="flex flex-1 flex-col px-5 pt-3 pb-6" onSubmit={(e) => { e.preventDefault(); if (url.trim()) connect() }}>
        <button type="button" disabled={busy} onClick={connect} className="flex items-center gap-4 rounded-2xl bg-panel p-3 text-left ring-1 ring-line">
          <span className="relative"><img src="media/poster.jpg" alt="" className="h-16 w-24 rounded-lg object-cover" /><span className="absolute top-1 left-1 rounded bg-pink px-1.5 text-[12px] font-semibold text-ink">Live</span></span>
          <span><span className="block text-[17px] font-medium">Court 2 camera</span><span className="block text-[14px] text-mute">Your venue’s stream</span></span>
        </button>
        <label className="mt-7 block">
          <span className="text-[15px] font-medium">Or paste a link</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" className="mt-2 h-13 w-full rounded-2xl bg-panel px-4 text-[16px] ring-1 ring-line outline-none placeholder:text-mute focus:ring-lime" />
        </label>
        <p className="mt-3 text-[14px] text-mute">Use streams you own or have permission to clip. In this demo, every link opens the Court 2 sample.</p>
        <span className="flex-1" />
        <Primary type="submit" disabled={busy || !url.trim()}>{busy ? 'Connecting…' : 'Connect'}</Primary>
      </form>
    </div>
  )
}

export function Live({ video: v }: { video: Video }) {
  const el = useRef<HTMLVideoElement>(null)
  const [t, setT] = useState(0)
  const [muted, setMuted] = useState(false)
  const [open, setOpen] = useState<Short | null>(null)
  const over = v.status === 'done'
  useEffect(() => {
    const m = el.current
    if (!m || over) return
    // Browsers may refuse sound without a tap; carry on muted if so.
    m.play().catch(() => { setMuted(true); m.muted = true; void m.play().catch(() => {}) })
  }, [])
  const onTime = () => {
    const now = el.current!.currentTime
    setT(now)
    const ready = SHORTS.filter((s) => now >= s.readyAt).map((s) => s.id)
    if (!over && ready.some((id) => !v.shorts.includes(id))) patchVideo(v.id, (x) => ({ shorts: [...new Set([...x.shorts, ...ready])] }))
  }
  const end = () => patchVideo(v.id, () => ({ status: 'done', shorts: SHORTS.map((s) => s.id) }))
  const list = SHORT_RANK.filter((id) => v.shorts.includes(id)).map((id) => SHORTS.find((s) => s.id === id)!)
  const chat = CHAT.filter((c) => c.t <= t).slice(-4)
  const burst = !over && CHAT.filter((c) => c.t <= t && c.t > t - 1.6).length >= 3

  return (
    <div className="relative flex h-full flex-col">
      <Header title={v.name} onBack={() => go(`/p/${v.projectId}`)} right={!over && <button onClick={() => { el.current?.pause(); patchVideo(v.id, () => ({ status: 'done' })) }} className="h-11 px-4 text-[15px] font-medium text-lime">Stop</button>} />
      <div className="relative aspect-[848/478] shrink-0 bg-black">
        <video ref={el} src="media/raw.mp4" poster="media/poster.jpg" playsInline muted={muted} onTimeUpdate={onTime} onEnded={end} className={`h-full w-full ${over ? 'opacity-40' : ''}`} />
        {over
          ? <span className="absolute inset-0 grid place-items-center text-[17px] font-medium">Stream ended</span>
          : <span className="absolute top-3 left-3 flex items-center gap-2 rounded bg-pink px-2 py-0.5 text-[14px] font-semibold text-ink tabular-nums">Live 0:{String(Math.floor(t)).padStart(2, '0')}</span>}
        {!over && muted && <button onClick={() => setMuted(false)} className="absolute right-3 bottom-3 h-10 rounded-full bg-night/85 px-4 text-[14px]">Turn sound on</button>}
      </div>
      {!over && (
        <div className={`h-32 shrink-0 overflow-hidden border-b-2 px-5 py-3 transition-colors ${burst ? 'border-amber bg-amber/10' : 'border-line'}`}>
          <div className="flex h-full flex-col justify-end gap-0.5">
            {chat.map((c) => <p key={c.t} className="rise truncate text-[15px]"><span className="text-mute">{c.who}</span> {c.text}</p>)}
            {!chat.length && <p className="text-[15px] text-mute">Waiting for chat</p>}
          </div>
          <span className="sr-only" aria-live="polite">{burst ? 'Chat burst' : ''}</span>
        </div>
      )}
      <div className="scroll flex-1 px-5 pt-5 pb-6">
        <h2 className="text-[20px] font-semibold">{list.length ? `${list.length} ${list.length === 1 ? 'clip' : 'clips'} ready` : over ? 'No clips this time' : 'Watching for moments'}</h2>
        {!list.length && <p className="mt-1 text-[15px] text-mute">{over ? 'The stream was stopped before anything stood out.' : 'Clips appear here while the stream is still running.'}</p>}
        <ul className="mt-3 divide-y divide-line">
          {list.map((s, i) => (
            <li key={s.id} className="rise">
              <button onClick={() => { el.current?.pause(); setOpen(s) }} className="flex w-full items-center gap-4 py-3 text-left">
                <span className="w-6 font-cond text-[30px] leading-none font-bold text-lime">{i + 1}</span>
                <span className="relative h-20 w-[45px] shrink-0 overflow-hidden rounded-md bg-panel"><video src={`media/raw.mp4#t=${s.start + 1.2}`} muted playsInline preload="metadata" className="h-full w-full object-cover" style={{ objectPosition: `${actionCentre(CLIPS.a, s.start + 1.2, s.follow) * 100}% 50%` }} /></span>
                <span className="min-w-0 flex-1"><span className="block text-[16px] leading-snug font-medium">{s.title}</span><span className="block text-[14px] text-mute">{(s.end - s.start).toFixed(1)} s. {s.why.join(', ')}</span></span>
                <Icon name="right" className="size-5 text-mute" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {open && <ShortView short={open} onClose={() => { setOpen(null); if (!over && t < DURATION - 0.3) void el.current?.play().catch(() => {}) }} />}
    </div>
  )
}

function ShortView({ short: s, onClose }: { short: Short; onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null)
  const [word, setWord] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    const m = v.current!
    m.currentTime = s.start
    void m.play().catch(() => { m.muted = true; void m.play().catch(() => {}) })
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (m.currentTime >= s.end || m.currentTime < s.start - 0.3) m.currentTime = s.start
      const b = box.current
      if (b) {
        const vw = b.clientHeight * (848 / 478), x = Math.min(0, Math.max(b.clientWidth - vw, b.clientWidth / 2 - actionCentre(CLIPS.a, m.currentTime, s.follow) * vw))
        m.style.cssText = `position:absolute;height:100%;width:${vw}px;max-width:none;transform:translate3d(${x}px,0,0)`
      }
      setWord(Math.min(s.words.length - 1, Math.max(0, Math.floor(((m.currentTime - s.start) / (s.end - s.start)) * s.words.length))))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [s])
  return (
    <div className="absolute inset-0 z-30 bg-black" role="dialog" aria-label={s.title}>
      <div ref={box} className="absolute inset-0 overflow-hidden" onClick={() => (v.current?.paused ? void v.current.play() : v.current?.pause())}>
        <video ref={v} src="media/raw.mp4" playsInline onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        {!playing && <span className="absolute inset-0 grid place-items-center"><PlayIcon playing={false} className="size-16" /></span>}
      </div>
      <p key={word} className="rise pointer-events-none absolute inset-x-4 bottom-[26%] text-center font-cond text-[64px] leading-[.9] font-bold uppercase" style={{ WebkitTextStroke: '8px #0b0d1c', paintOrder: 'stroke fill', color: word % 2 ? '#c6f432' : '#fff' }}>{s.words[word]}</p>
      <IconButton icon="close" label="Close" onClick={onClose} className="absolute top-3 left-3 bg-night/70" />
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-5 pt-16 pb-6">
        <p className="mb-3 text-[17px] font-medium">{s.title}</p>
        <Primary onClick={async () => { v.current?.pause(); setNote(await share()) }}><Icon name="share" />Share</Primary>
        <p className="mt-2 text-center text-[13px] text-white/70" aria-live="polite">{note || 'Sample captions. Share sends a sample render.'}</p>
      </div>
    </div>
  )
}
