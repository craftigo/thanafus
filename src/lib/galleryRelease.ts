import { supabase } from '@/utils/supabase'
import { galleryPreview } from './galleryPhotos'

const previewKey = 'thanafus-gallery-preview:finale-open'

// Only the local development preview uses browser storage. Production requires
// a positive database response, even for a visitor who has seen the Finale before.
async function readRelease(): Promise<boolean | null> {
  if (galleryPreview) return localStorage.getItem(previewKey) === 'true'
  if (!supabase) return null
  const request = supabase.rpc('gallery_finale_open')
  if (typeof AbortSignal.timeout === 'function') request.abortSignal(AbortSignal.timeout(8000))
  const { data, error } = await request
  return !error && typeof data === 'boolean' ? data : null
}

export async function setFinaleOpen(open: boolean) {
  if (galleryPreview) {
    localStorage.setItem(previewKey, String(open))
    return
  }
  if (!supabase) throw Error('Gallery unavailable')
  const { data, error } = await supabase.rpc('set_gallery_finale_open', { p_open: open })
  if (error || data !== open) throw Error('Could not update Finale')
}

// Refresh open gallery tabs after a team decision. Discard stale reads when
// switching tabs, leaving the gallery or starting a newer check.
export function watchFinaleRelease(onChange: (open: boolean | null) => void) {
  let generation = 0
  async function check() {
    const current = ++generation
    const open = await readRelease().catch(() => null)
    if (current === generation) onChange(open)
  }
  function onStorage(event: StorageEvent) {
    if (event.key === previewKey || event.key === null) void check()
  }
  void check()
  window.addEventListener('focus', check)
  if (galleryPreview) window.addEventListener('storage', onStorage)
  const timer = galleryPreview ? undefined : window.setInterval(() => {
    if (!document.hidden) void check()
  }, 20000)
  return () => {
    ++generation
    window.clearInterval(timer)
    window.removeEventListener('focus', check)
    window.removeEventListener('storage', onStorage)
  }
}
