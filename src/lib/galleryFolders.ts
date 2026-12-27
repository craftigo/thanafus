export const gateways = [
  { id: 'gateway-1', name: 'Azhiyur', label: 'Gateway 1' },
  { id: 'gateway-2', name: 'Athinhal', label: 'Gateway 2' },
  { id: 'gateway-3', name: 'Alakkode', label: 'Gateway 3' },
] as const

const finals = [
  { id: 'hifz-finale', name: 'Hifz Finale', label: 'Hifz Finale' },
  { id: 'dawa-finale', name: 'Da’wa Finale', label: 'Da’wa Finale' },
] as const

// Public shelves and media destinations use the same five writable albums.
export const galleryGroups = [
  { id: 'pre-finale', name: 'Pre-Finale', albums: gateways },
  { id: 'finale', name: 'Finale', albums: finals },
] as const

export const albums = [...gateways, ...finals] as const
export type Album = typeof albums[number]
export type AlbumId = Album['id']
export const albumById = (id: string) => albums.find(a => a.id === id)
export const galleryGroupById = (id: string) =>
  galleryGroups.find(group => group.id === (id === 'gateways' ? 'pre-finale' : id))
export const groupForAlbum = (id: AlbumId) =>
  galleryGroups.find(group => group.albums.some(album => album.id === id))!

export const isFinaleFolder = (id: string) => id === 'finale' || finals.some(album => album.id === id)
export const galleryComingSoon = (id: string, approved: boolean | null = false) =>
  isFinaleFolder(id) && approved !== true

export function photoPaths(album: AlbumId, id: string) {
  if (!albumById(album) || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid gallery photo')
  return { full: album + '/full/' + id + '.jpg', thumb: album + '/thumb/' + id + '.jpg' }
}
export const albumName = (album: Album) =>
  album.name === album.label ? album.name : album.label + ' · ' + album.name

export function photoSize(width: number, height: number, limit: number) {
  const scale = Math.min(1, limit / Math.max(width, height))
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}
