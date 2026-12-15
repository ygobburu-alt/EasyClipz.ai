import type { ButtonHTMLAttributes, ReactNode } from 'react'

const PATHS = {
  back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4',
  send: 'M5 12h14M13 6l6 6-6 6', undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-2', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', save: 'M12 4v11M8 11l4 4 4-4M5 20h14', check: 'M5 13l4 4L19 7', close: 'M6 6l12 12M18 6L6 18',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', reel: 'M7 3h10v18H7zM10.5 9.5v5l4-2.5z', live: 'M12 12h.01M8.5 8.5a5 5 0 000 7M15.5 8.5a5 5 0 010 7M5.6 5.6a9 9 0 000 12.8M18.4 5.6a9 9 0 010 12.8',
  camera: 'M4 7h11v10H4zM15 11l5-3v8l-5-3z', gallery: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', more: 'M12 6h.01M12 12h.01M12 18h.01',
  left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', minus: 'M5 12h14',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name, className = 'size-5' }: { name: IconName; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
export const PlayIcon = ({ playing, className = 'size-5' }: { playing: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d={playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5l12 7-12 7z'} /></svg>
)

type B = ButtonHTMLAttributes<HTMLButtonElement>
export const Primary = ({ className = '', ...p }: B) =>
  <button {...p} className={`flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-lime text-[17px] font-semibold text-ink transition active:scale-[.98] disabled:opacity-35 ${className}`} />
export const Quiet = ({ className = '', ...p }: B) =>
  <button {...p} className={`flex h-13 items-center justify-center gap-2 rounded-2xl bg-panel px-5 text-[16px] font-medium transition active:scale-[.98] disabled:opacity-35 ${className}`} />
export const IconButton = ({ icon, label, className = '', ...p }: B & { icon: IconName; label: string }) =>
  <button {...p} aria-label={label} title={label} className={`grid size-11 shrink-0 place-items-center rounded-full transition active:bg-panel disabled:opacity-30 ${className}`}><Icon name={icon} /></button>

export const Header = ({ title, onBack, right }: { title: ReactNode; onBack: () => void; right?: ReactNode }) => (
  <header className="flex h-14 shrink-0 items-center gap-1 px-2">
    <IconButton icon="back" label="Back" onClick={onBack} />
    <h1 className="min-w-0 flex-1 truncate text-[17px] font-semibold">{title}</h1>
    {right}
  </header>
)

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end">
      <button aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" className="sheet relative rounded-t-3xl bg-panel px-5 pt-5 pb-7">{children}</div>
    </div>
  )
}
export const Bars = () => <span className="bars flex h-4 items-center gap-[3px]" aria-hidden="true"><i /><i /><i /><i /></span>
