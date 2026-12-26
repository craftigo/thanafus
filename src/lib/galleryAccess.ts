import { supabase } from '@/utils/supabase'
import { galleryPreview } from './galleryPhotos'

type Access = 'local' | 'unconfigured' | 'enabled' | 'disabled' | 'unavailable'
export async function galleryAccess(): Promise<Access> {
  if (galleryPreview || !supabase) return 'local'
  const { data, error } = await supabase.rpc('gallery_access')
  if (error?.code === 'PGRST202') return 'unconfigured'
  if (error || !['enabled','disabled','unconfigured'].includes(data)) return 'unavailable'
  return data
}

export async function canPublishGallery() {
  if (galleryPreview) return true
  if (!supabase || !(await supabase.auth.getSession()).data.session) return false
  const { data, error } = await supabase.rpc('gallery_can_publish')
  return !error && data === true
}

export async function loginMedia(code: string, localCode: string) {
  const access = await galleryAccess()
  // Preserve the existing offline studio during setup. Local sessions have no Storage write access.
  if (access === 'local' || access === 'unconfigured') return Boolean(localCode && code === localCode.trim())
  if (access !== 'enabled' || !supabase) return false
  const { error } = await supabase.auth.signInWithPassword({ email: 'media@thanafus.local', password: code })
  if (error) return false
  if (await canPublishGallery()) return true
  await supabase.auth.signOut({ scope: 'local' })
  return false
}

export async function setGalleryCode(value: string) {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('admin_set_gallery_code', { p_code: value.trim() })
  return !error && data === true
}
