import type { SupabaseClient } from '@supabase/supabase-js'
import { isFinaleFolder, photoPaths, type AlbumId } from './galleryFolders.ts'

type Bucket = ReturnType<SupabaseClient['storage']['from']>
export const pageSize = 24
export interface GalleryPhoto { id: string; url: string; thumb: string }
export const galleryBucket = (album: AlbumId) => isFinaleFolder(album) ? 'festival-finale' : 'festival-gallery'

export async function readFolder(store: Bucket, album: AlbumId, offset: number): Promise<GalleryPhoto[]> {
  const { data, error } = await store.list(album + '/thumb', {
    limit: pageSize, offset, sortBy: { column: 'created_at', order: 'desc' },
  })
  if (error) throw error
  const files = data.flatMap(file => {
    if (!/^[a-f0-9-]{36}\.jpg$/.test(file.name)) return []
    const id = file.name.slice(0, -4)
    return [{ id, ...photoPaths(album, id) }]
  })
  if (!files.length) return []
  if (!isFinaleFolder(album)) return files.map(({ id, full, thumb }) => ({
    id, url: store.getPublicUrl(full).data.publicUrl, thumb: store.getPublicUrl(thumb).data.publicUrl,
  }))
  // Batch the private image and thumbnail links for the whole page in one request.
  const signed = await store.createSignedUrls(files.flatMap(file => [file.full, file.thumb]), 1800)
  if (signed.error) throw signed.error
  const links = new Map(signed.data.map(item => [item.path, item.signedUrl]))
  return files.map(file => {
    const url = links.get(file.full), thumb = links.get(file.thumb)
    if (!url || !thumb) throw Error('Finale photo unavailable')
    return { id: file.id, url, thumb }
  })
}

export async function savePhotoPair(store: Bucket, album: AlbumId, id: string, full: Blob, thumb: Blob) {
  const paths = photoPaths(album, id)
  // Publishing the thumbnail last prevents visitors seeing a photo without its download.
  const original = await store.upload(paths.full, full)
  if (original.error) throw original.error
  const small = await store.upload(paths.thumb, thumb)
  if (small.error) {
    await store.remove([paths.full])
    throw small.error
  }
}

export async function deletePhotoPair(store: Bucket, album: AlbumId, id: string) {
  const paths = photoPaths(album, id)
  const { data, error } = await store.remove([paths.thumb, paths.full])
  if (error || data?.length !== 2) throw Error('Could not remove this photo. Check your media team access.')
}
