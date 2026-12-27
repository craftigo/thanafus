import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ImagePlus, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { galleryGroups, groupForAlbum, albumName, type Album, type AlbumId } from '@/lib/galleryFolders'
import { galleryPreview, publishPhoto, removePhoto } from '@/lib/galleryPhotos'
import { canPublishGallery } from '@/lib/galleryAccess'
import { setFinaleOpen, watchFinaleRelease } from '@/lib/galleryRelease'
import { GalleryImage } from './GalleryImage'
import { useGallery } from '@/lib/useGallery'

function PhotoLibrary({ album, closed }: { album: AlbumId; closed: boolean }) {
  const { photos, status, more, next, refresh } = useGallery(album)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [confirmId, setConfirmId] = useState('')
  async function remove(id: string) {
    setBusy(true)
    try {
      await removePhoto(album, id)
      setNotice('Photo removed.')
      refresh()
    } catch { setNotice('Unable to remove this photo. Check your access and try again.') }
    finally { setConfirmId(''); setBusy(false) }
  }

  return <section className="galleryRegion space-y-4">
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-heading font-semibold text-lg">{galleryPreview ? 'Preview photos' : closed ? 'Uploaded photos' : 'Published photos'}</h2>
      <button onClick={refresh} disabled={busy || status === 'loading'} className="flex items-center gap-1.5 cursor-pointer text-xs">
        <RefreshCw size={14} /> Refresh
      </button>
    </div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <div className="galleryGrid gap-3" aria-busy={status === 'loading'}>
      {photos.map(photo => <div key={photo.id} className="overflow-hidden rounded-2xl border border-current/20">
        <GalleryImage key={photo.thumb} src={photo.thumb} alt="Gallery photo" />
        <div className="p-3 text-xs">
          {photo.id === confirmId ? <div className="flex flex-wrap gap-3 items-center">
            <strong>Remove photo?</strong>
            <button disabled={busy} className="cursor-pointer" onClick={() => setConfirmId('')}>Cancel</button>
            <button disabled={busy} onClick={() => remove(photo.id)} className="cursor-pointer text-red-500 font-bold">Remove</button>
          </div> : <button disabled={busy} className="flex gap-2 items-center cursor-pointer"
            onClick={() => setConfirmId(photo.id)}><Trash2 size={14} /> Remove</button>}
        </div>
      </div>)}
      {status === 'loading' && Array.from({ length: 4 }, (_, index) =>
        <div key={index} aria-hidden="true" className="overflow-hidden rounded-2xl border border-current/20">
          <GalleryImage />
          <div className="p-3"><div className="w-16 h-4 rounded-full bg-current/10" /></div>
        </div>)}
    </div>
    <div className="text-sm" role="status">
      {status === 'loading' ? <span className="sr-only">Loading photos…</span> : status === 'error'
        ? 'Gallery storage is unavailable. Check the connection and gallery setup.'
        : !photos.length ? 'No photos in this folder yet.' : more &&
          <button disabled={busy} onClick={next} className="cursor-pointer underline">Load more photos</button>}
    </div>
  </section>
}

export function GalleryPublisher() {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  useEffect(() => {
    let mounted = true
    const check = () => void canPublishGallery().catch(() => false).then(ok => { if (mounted) setAllowed(ok) })
    check()
    window.addEventListener('focus', check)
    return () => { mounted = false; window.removeEventListener('focus', check) }
  }, [])
  const [folder, setFolder] = useState<Album>(galleryGroups[0].albums[0])
  const group = groupForAlbum(folder.id)
  const finale = group.id === 'finale'
  const [open, setOpen] = useState<boolean | null>()
  const [saving, setSaving] = useState(false)
  const [releaseError, setReleaseError] = useState(false)
  const closed = finale && open !== true
  useEffect(() => {
    if (!finale || saving) return
    return watchFinaleRelease(setOpen)
  }, [finale, saving])
  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState('')
  const [uploading, setUploading] = useState(false)
  const busy = uploading || saving
  const [version, setVersion] = useState(0)
  const stop = useRef(false)
  function selectFolder(next: Album) {
    if (groupForAlbum(next.id) !== group) {
      setOpen(undefined)
      setReleaseError(false)
    }
    setFolder(next)
    setProgress('')
  }
  async function changeRelease() {
    if (!allowed || !finale || busy || typeof open !== 'boolean') return
    setSaving(true)
    setReleaseError(false)
    try {
      await setFinaleOpen(!open)
      setOpen(!open)
    } catch { setReleaseError(true) }
    finally { setSaving(false) }
  }
  const selectFiles = (list: FileList | null) => {
    if (!list?.length || busy) return
    setFiles(Array.from(list))
    setProgress('')
  }
  async function publish() {
    if (!allowed || busy || !files.length) return
    setUploading(true)
    stop.current = false
    let count = 0
    const failed: File[] = []
    let reason = ''
    for (const [i,file] of files.entries()) {
      if (stop.current) { failed.push(...files.slice(i)); break }
      setProgress('Uploading ' + (i+1) + ' of ' + files.length + ' · ' + file.name)
      try { await publishPhoto(folder.id, file); count++ }
      catch (error) {
        failed.push(file)
        reason = error instanceof Error ? error.message : 'Check your media team access.'
      }
    }
    const report = count + ' of ' + files.length + (galleryPreview ? ' saved in preview' : closed ? ' uploaded' : ' published') + ' · ' + albumName(folder)
    setProgress(report + (failed.length ? '. Remaining files are selected. ' + reason : ''))
    setFiles(failed)
    if (count) setVersion(v => v + 1)
    setUploading(false)
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-heading font-semibold">Festival Gallery</h1>
        <p className="text-sm opacity-75 mt-1">Select the folder where visitors will see these photos.</p>
      </div>
      {!closed && <a className="inline-flex items-center gap-1 text-sm font-bold" href={'/#gallery/' + folder.id}
            target="_blank" rel="noopener noreferrer">View folder <ArrowUpRight size={17} /></a>}
    </div>
    {allowed === false && <p className="rounded-xl p-3 bg-amber-400/15 text-sm" role="alert">
      Uploads require a verified media or admin session. Sign in again after the gallery is configured.
    </p>}
    {galleryPreview && <p className="rounded-xl p-3 bg-amber-400/15 text-sm" role="status">
      Local preview only. Photos stay in this browser and are never published to the live site.
    </p>}
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-current/5" role="group" aria-label="Festival stage">
        {galleryGroups.map(stage => <button key={stage.id} type="button" disabled={busy}
          aria-pressed={stage.id === group.id}
          onClick={() => { if (stage !== group) selectFolder(stage.albums[0]) }}
          className={'rounded-xl px-3 py-2 text-sm font-semibold cursor-pointer ' +
            (stage.id === group.id ? 'bg-sky-400/20 text-sky-500' : 'hover:bg-current/5')}>{stage.name}</button>)}
      </div>
      <div className={group.albums.length === 3 ? 'grid gap-2 sm:grid-cols-3' : 'grid gap-2 sm:grid-cols-2'}
        role="group" aria-label={group.name + ' destination folder'}>
        {group.albums.map(a => <button key={a.id} disabled={busy} type="button" aria-pressed={a.id === folder.id}
          onClick={() => selectFolder(a)}
          className={'flex items-center justify-between gap-2 rounded-2xl border p-3 text-left text-sm cursor-pointer ' +
            (folder.id === a.id ? 'bg-sky-400 text-slate-950 border-sky-400' : 'border-current/20 hover:bg-sky-400/10')}>
          <span>{a.name !== a.label && <small className="block text-xs mb-1">{a.label}</small>}
            <strong>{a.name}</strong></span>
          {a.id === folder.id && <Check size={16} />}
        </button>)}
      </div>
    </div>

    {finale && <section className="rounded-2xl border border-current/15 p-4 space-y-2" aria-label="Finale visibility">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <strong className="text-sm" role="status">Finale · {open === undefined ? 'Checking…' : open === null ? 'Status unavailable' : open ? 'Open' : 'Coming soon'}</strong>
        <button type="button" disabled={!allowed || busy || typeof open !== 'boolean'} onClick={changeRelease}
          className="text-sm font-bold rounded-xl px-4 py-2 cursor-pointer disabled:opacity-50 bg-sky-400 text-slate-950">
          {saving ? 'Saving…' : open ? 'Close Finale' : 'Approve & open Finale'}
        </button>
      </div>
      <p className="text-sm opacity-80">{open
        ? 'Closing Finale hides both albums from the gallery. Uploaded photos are kept.'
        : 'Approval opens Hifz Finale and Da’wa Finale together. Uploading photos alone keeps Finale closed.'}</p>
      {releaseError && <p role="alert" className="text-sm text-red-500">Could not save. Check your media access and try again.</p>}
    </section>}

    <section className="space-y-4 rounded-2xl border border-current/15 p-4 md:p-6">
      <label onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault(); selectFiles(event.dataTransfer.files)
        }}
        className="relative w-full border-2 border-dashed border-sky-400/50 bg-sky-400/5 rounded-xl flex flex-col items-center gap-2 p-6 hover:bg-sky-400/10 focus-within:ring-2 focus-within:ring-sky-400">
        <ImagePlus size={32} className="text-sky-500" />
        <strong>Select or drop photos</strong>
        <span className="text-xs opacity-75">JPG, PNG or WebP · Up to 20 MB each</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy}
          className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" aria-label="Select gallery photos"
          onChange={event => { selectFiles(event.target.files); event.target.value = '' }} />
      </label>
      {files.length > 0 && <div className="flex gap-3 items-center text-xs">
        <span className="truncate">{files.length} selected · {files.map(f => f.name).join(', ')}</span>
        <button type="button" disabled={busy} className="underline cursor-pointer" onClick={() => setFiles([])}>Clear</button>
      </div>}
      <div className="flex flex-wrap gap-3 items-center">
        <button disabled={!allowed || !files.length || busy} onClick={publish}
          className="cursor-pointer disabled:cursor-default disabled:opacity-50 bg-sky-400 text-slate-950 font-bold text-sm rounded-xl px-4 py-3 inline-flex gap-2 items-center">
          <UploadCloud size={18} /> {uploading ? 'Uploading…' : (galleryPreview ? 'Preview in ' : closed ? 'Upload to ' : 'Publish to ') + albumName(folder)}
        </button>
        {uploading && <button className="underline text-xs cursor-pointer" onClick={() => { stop.current = true }}>Stop after this photo</button>}
        {!galleryPreview && !closed && <span className="text-xs opacity-75">Published photos are public and downloadable.</span>}
      </div>
      {progress && <p role="status" className="text-sm break-words">{progress}</p>}
    </section>
    {allowed && <PhotoLibrary key={folder.id + ':' + version} album={folder.id} closed={closed} />}
  </div>
}
