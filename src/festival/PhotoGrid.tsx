import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Expand, X } from 'lucide-react'
import { downloadPhoto, type GalleryPhoto } from '@/lib/galleryPhotos'
import type { AlbumId } from '@/lib/galleryFolders'
import { useGallery } from '@/lib/useGallery'
import { GalleryImage } from '@/components/media/GalleryImage'

function SavePhoto({ photo, album }: { photo: GalleryPhoto; album: AlbumId }) {
  const [state, setState] = useState<'idle'|'saving'|'error'>('idle')
  return <button type="button" className="gallerySave" disabled={state === 'saving'} onClick={async () => {
    setState('saving')
    try { await downloadPhoto(photo, album); setState('idle') }
    catch { setState('error') }
  }}>
    <Download aria-hidden="true" size={17} />
    {state === 'saving' ? 'Saving…' : state === 'error' ? 'Retry download' : 'Download'}
  </button>
}

function PhotoViewer({ photos, album, title, start, close }: {
  photos: GalleryPhoto[]; album: AlbumId; title: string; start: number; close: () => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const touch = useRef<{x: number; y: number} | null>(null)
  const [index, setIndex] = useState(start)
  const photo = photos[index]
  const move = (delta: number) => setIndex(i => (i + delta + photos.length) % photos.length)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog className="photoViewer" aria-label={title} ref={modal} onClose={close}
    onClick={event => { if (event.target === event.currentTarget) modal.current?.close() }}
    onKeyDown={event => {
      if (event.key === 'ArrowLeft') move(-1)
      if (event.key === 'ArrowRight') move(1)
    }}>
    <div className="photoSheet">
      <div className="viewerBar">
        <strong>{title}</strong>
        <button aria-label="Close photo" onClick={() => modal.current?.close()}><X /></button>
      </div>
      <div className="viewerImage" onTouchStart={event => {
        const point = event.touches[0]
        touch.current = event.touches.length === 1 ? {x: point.clientX, y: point.clientY} : null
      }} onTouchEnd={event => {
        if (!touch.current) return
        const dx = event.changedTouches[0].clientX - touch.current.x
        const dy = event.changedTouches[0].clientY - touch.current.y
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) move(dx < 0 ? 1 : -1)
        touch.current = null
      }}>
        <GalleryImage key={photo.url} src={photo.url} preview={photo.thumb} alt={title + ' · Photo ' + (index + 1)} />
      </div>
      <div className="viewerBar">
        {photos.length > 1 && <button aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft /></button>}
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        {photos.length > 1 && <button aria-label="Next photo" onClick={() => move(1)}><ChevronRight /></button>}
        <SavePhoto key={photo.id} photo={photo} album={album} />
      </div>
    </div>
  </dialog>
}

export function PhotoGrid({ photos, loading, album, title }: {
  photos: GalleryPhoto[]; loading: boolean; album: AlbumId; title: string
}) {
  const [selected, select] = useState<number | null>(null)
  return <>
    <div className="galleryGrid festivalPhotos" aria-busy={loading}>
      {photos.map((photo, index) => <figure key={photo.id}>
        <button type="button" className="openPhoto" aria-label={'Open photo ' + (index + 1)}
          onClick={() => select(index)}>
          <GalleryImage key={photo.thumb} src={photo.thumb} eager={index < 4} alt={title + ' · Photo ' + (index + 1)} />
          <Expand size={20} aria-hidden="true" />
        </button>
        <figcaption><span>#{String(index + 1).padStart(2,'0')}</span><SavePhoto album={album} photo={photo}/></figcaption>
      </figure>)}
      {loading && Array.from({ length: photos.length ? 4 : 8 }, (_, index) =>
        <figure className="photoPlaceholder" aria-hidden="true" key={index}>
          <GalleryImage />
          <figcaption />
        </figure>)}
    </div>
    {selected !== null && photos[selected] && <PhotoViewer album={album} title={title} photos={photos}
      start={selected} close={() => select(null)} />}
  </>
}

export function PublicPhotos({ album, title }: { album: AlbumId; title: string }) {
  const { photos, status, more, next, refresh } = useGallery(album)
  return <div className="galleryRegion">
    <PhotoGrid photos={photos} loading={status === 'loading'} album={album} title={title} />
    {status === 'loading' ? <span className="photoLoadingText" role="status">Loading photos…</span> :
      status === 'error' ? <div className="photoStatus" role="status">Photos are unavailable right now.
        <button className="cta" onClick={refresh}>Try again</button></div> :
      !photos.length ? <div className="photoStatus" role="status">
        <img src="/festival/assets/nav-gallery.webp" width="48" height="48" alt=""/><h2>No photos yet</h2>
        <p>The media team’s photos will appear here.</p>
      </div> : more && <button className="cta photoMore" onClick={next}>Load more photos</button>}
  </div>
}
