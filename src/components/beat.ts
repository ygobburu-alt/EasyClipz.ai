// A small synthesised drum loop, so "add music" can be heard without shipping a song.
let ctx: AudioContext | null = null
let timer: ReturnType<typeof setInterval> | null = null

function hit(at: number, kind: 'kick' | 'hat' | 'bass', note = 55) {
  const c = ctx!, g = c.createGain()
  g.connect(c.destination)
  if (kind === 'hat') {
    const len = Math.floor(c.sampleRate * 0.04), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const s = c.createBufferSource(), f = c.createBiquadFilter()
    f.type = 'highpass'; f.frequency.value = 7000
    s.buffer = buf; g.gain.value = 0.07; s.connect(f).connect(g); s.start(at)
    return
  }
  const o = c.createOscillator(), len = kind === 'kick' ? 0.16 : 0.22
  o.type = kind === 'kick' ? 'sine' : 'triangle'
  o.frequency.setValueAtTime(kind === 'kick' ? 130 : note, at)
  if (kind === 'kick') o.frequency.exponentialRampToValueAtTime(42, at + 0.12)
  g.gain.setValueAtTime(kind === 'kick' ? 0.35 : 0.14, at)
  g.gain.exponentialRampToValueAtTime(0.001, at + len)
  o.connect(g); o.start(at); o.stop(at + len)
}

export function startBeat() {
  if (timer) return
  ctx ??= new AudioContext()
  void ctx.resume()
  const step = 60 / 116 / 2
  let n = 0, next = ctx.currentTime + 0.05
  timer = setInterval(() => {
    while (next < ctx!.currentTime + 0.3) {
      if (n % 4 === 0) hit(next, 'kick')
      if (n % 2 === 1) hit(next, 'hat')
      if (n % 8 === 3 || n % 8 === 6) hit(next, 'bass', n % 16 < 8 ? 55 : 65.4)
      n++; next += step
    }
  }, 80)
}
export function stopBeat() {
  if (timer) clearInterval(timer)
  timer = null
}
