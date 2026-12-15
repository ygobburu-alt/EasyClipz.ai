// The shared file is the pre-made reel, not a render of the current edit. The screen says so.
const FILE = 'media/broadcast.mp4'

export async function share(): Promise<string> {
  try {
    const blob = await (await fetch(FILE)).blob()
    const file = new File([blob], 'easyclipz-sample.mp4', { type: 'video/mp4' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'EasyClipz' })
      return 'Shared'
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return ''
  }
  save()
  return 'Sharing is not available here, so the sample was saved'
}
export function save() {
  const a = document.createElement('a')
  a.href = FILE
  a.download = 'easyclipz-sample.mp4'
  a.click()
  return 'Sample reel saved'
}
