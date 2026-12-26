import { useState } from 'react'
import './galleryImage.css'

type ImageProps = {
  src?: string
  alt?: string
  preview?: string
  eager?: boolean
}

// The same frame occupies the space while listing, fetching and decoding a photo.
export function GalleryImage({ src, alt = '', preview, eager }: ImageProps) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const loading = state === 'loading'
  return <span className="galleryFrame" data-phase={state} aria-busy={loading}>
    {preview && state !== 'error' && <img className="galleryProxy" src={preview} alt=""
      onError={event => { event.currentTarget.hidden = true }} />}
    {src && state !== 'error' && <img className="galleryPrint"
      src={src} alt={alt} loading={eager || preview ? 'eager' : 'lazy'} decoding="async"
      onLoad={async event => {
        const image = event.currentTarget
        try { await image.decode() }
        catch { if (!image.naturalWidth) { setState('error'); return } }
        setState('ready')
      }}
      onError={() => setState('error')} />}
    {state === 'error' && (preview
      ? <button type="button" onClick={() => setState('loading')}>Retry photo</button>
      : <span>Preview unavailable</span>)}
  </span>
}
