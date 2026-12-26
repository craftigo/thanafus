import { useEffect, useRef, useState } from 'react'
import type { AlbumId } from './galleryFolders'
import { listPhotos, pageSize, releasePhotos, type GalleryPhoto } from './galleryPhotos'

export function useGallery(album: AlbumId) {
  const [version, setVersion] = useState(0)
  const [offset, setOffset] = useState(0)
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [status, setStatus] = useState<'loading'|'ready'|'error'>('loading')
  const [more, setMore] = useState(false)

  const held = useRef<GalleryPhoto[]>([])
  useEffect(() => () => { releasePhotos(held.current); held.current = [] }, [album])
  useEffect(() => {
    setPhotos([])
    setMore(false)
    setOffset(0)
  }, [album])
  useEffect(() => {
    let active = true
    setStatus('loading')
    listPhotos(album, offset).then(rows => {
      if (!active) { releasePhotos(rows); return }
      if (!offset) releasePhotos(held.current)
      held.current = offset ? [...held.current, ...rows] : rows
      setMore(rows.length === pageSize)
      setPhotos(prev => {
        if (!offset) return rows
        const seen = new Set(prev.map(p => p.id))
        return [...prev, ...rows.filter(p => !seen.has(p.id))]
      })
      setStatus('ready')
    }).catch(() => { if (active) setStatus('error') })
    return () => { active = false }
  }, [album, version, offset])

  return { photos, status, more, next: () => setOffset(n => n + pageSize),
    refresh: () => { setOffset(0); setVersion(n => n + 1) } }
}
