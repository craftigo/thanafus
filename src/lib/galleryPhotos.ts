import { supabase } from '@/utils/supabase'
import { photoSize, type AlbumId } from './galleryFolders'

import { deletePhotoPair, galleryBucket, readFolder, savePhotoPair, pageSize, type GalleryPhoto } from './galleryStorage'

export const galleryPreview = import.meta.env.DEV && (!supabase || import.meta.env.VITE_GALLERY_PREVIEW === 'true')
export { pageSize, type GalleryPhoto } from './galleryStorage'
interface LocalPhoto { id: string; album: AlbumId; created: number; full: Blob; thumb: Blob }

// Development only. Production never treats a browser-only save as a published photo.
let localDatabase: Promise<IDBDatabase> | undefined
async function local<T>(operation: (table: IDBObjectStore) => IDBRequest<T>, write = false) {
  if (!galleryPreview) throw Error('Local gallery disabled')
  localDatabase ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('thanafus-gallery-preview', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('album', 'album')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const db = await localDatabase
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('photos', write ? 'readwrite' : 'readonly')
    const request = operation(tx.objectStore('photos'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}

function storage(album: AlbumId) {
  if (!supabase) throw Error('Gallery storage is unavailable.')
  return supabase.storage.from(galleryBucket(album))
}

export async function listPhotos(album: AlbumId, offset: number): Promise<GalleryPhoto[]> {
  if (galleryPreview) {
    const all: LocalPhoto[] = await local(table => table.index('album').getAll(album))
    return all.sort((a,b) => b.created - a.created).slice(offset, offset + pageSize).map(row => ({
      id: row.id, url: URL.createObjectURL(row.full), thumb: URL.createObjectURL(row.thumb),
    }))
  }
  return readFolder(storage(album), album, offset)
}

export function releasePhotos(photos: GalleryPhoto[]) {
  if (galleryPreview) for (const p of photos) {
    URL.revokeObjectURL(p.thumb)
    URL.revokeObjectURL(p.url)
  }
}

async function jpeg(image: ImageBitmap, limit: number, quality: number) {
  const canvas = document.createElement('canvas')
  const [width, height] = photoSize(image.width, image.height, limit)
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Image resize failed.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(Error('Could not convert the photo.'))
  }, 'image/jpeg', quality))
}

export async function publishPhoto(album: AlbumId, file: File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024)
    throw Error('Choose a JPG, PNG or WebP up to 20 MB.')
  const image = await createImageBitmap(file)
  let full: Blob, thumb: Blob
  try {
    full = await jpeg(image, 2560, .92)
    thumb = await jpeg(image, 640, .8)
  } finally {
    image.close()
  }
  const id = crypto.randomUUID()
  if (galleryPreview) {
    await local(table => table.add({ id, album, created: Date.now(), thumb, full }), true)
    return
  }
  await savePhotoPair(storage(album), album, id, full, thumb)
}

export async function removePhoto(album: AlbumId, id: string) {
  if (galleryPreview) {
    await local(table => table.delete(id), true)
    return
  }
  await deletePhotoPair(storage(album), album, id)
}

export async function downloadPhoto(photo: GalleryPhoto, name: string) {
  const response = await fetch(photo.url)
  if (!response.ok) throw Error('Download unavailable')
  const blob = await response.blob()
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = name + '-' + photo.id.slice(0, 8) + (blob.type === 'image/png' ? '.png' : '.jpg')
  link.href = href
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
