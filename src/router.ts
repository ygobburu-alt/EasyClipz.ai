import { useSyncExternalStore } from 'react'

const read = () => location.hash.slice(1) || '/'
export const usePath = () =>
  useSyncExternalStore((l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l) }, read)
export const go = (path: string) => { location.hash = path }
/** Swap the current screen without adding a step to the back button. */
export const swap = (path: string) => location.replace('#' + path)
