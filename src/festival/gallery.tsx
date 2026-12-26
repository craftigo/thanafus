import { createRoot } from 'react-dom/client'
import type { AlbumId } from '@/lib/galleryFolders'
import { PublicPhotos } from './PhotoGrid'

export function mountGalleryPhotos(node: HTMLElement, album: AlbumId, title: string) {
  const root = createRoot(node)
  root.render(<PublicPhotos album={album} title={title} />)
  // Photo pages use their own storage feed, independent of festival score refreshes.
  return Object.assign(() => root.unmount(), { refresh: () => {} })
}
