import { useEffect, useRef, useState } from 'react'
import { Bars, Icon } from './ui'

interface Props {
  placeholder: string
  /** What the mic "hears". The demo types it out, so a noisy room cannot break it. */
  spoken: string
  disabled?: boolean
  onSend: (text: string) => void
}
export function MicInput({ placeholder, spoken, disabled, onSend }: Props) {
  const [text, setText] = useState('')
  const { listening, start } = useDictation(spoken, setText, (t) => { setText(''); onSend(t) })
  const send = () => { const t = text.trim(); if (t && !listening) { setText(''); onSend(t) } }
  return (
    <form className={`flex h-13 items-center gap-1 rounded-full bg-panel pr-1 pl-5 ring-1 transition ${listening ? 'ring-lime' : 'ring-line'}`} onSubmit={(e) => { e.preventDefault(); send() }}>
      {listening && <span className="pr-2 text-lime"><Bars /></span>}
      <input
        value={text} onChange={(e) => setText(e.target.value)} disabled={disabled} readOnly={listening} placeholder={listening ? 'Listening…' : placeholder} aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute"
      />
      {text && !listening
        ? <button type="submit" aria-label="Send" className="grid size-11 place-items-center rounded-full bg-lime text-ink"><Icon name="send" /></button>
        : <button type="button" aria-label="Speak" disabled={disabled || listening} onClick={start} className="grid size-11 place-items-center rounded-full bg-lime text-ink disabled:opacity-40"><Icon name="mic" /></button>}
    </form>
  )
}

export function useDictation(spoken: string, onText: (t: string) => void, onDone: (t: string) => void) {
  const [listening, setListening] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const start = () => {
    const words = spoken.split(' ')
    let n = 0
    onText('')
    setListening(true)
    const next = () => {
      if (n < words.length) {
        onText(words.slice(0, ++n).join(' '))
        timer.current = setTimeout(next, 130 + (n % 3) * 60)
      } else {
        timer.current = setTimeout(() => { setListening(false); onDone(spoken) }, 450)
      }
    }
    timer.current = setTimeout(next, 650)
  }
  return { listening, start }
}
