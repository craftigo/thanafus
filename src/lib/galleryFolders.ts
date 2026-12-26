export const gateways = [
  { id: 'gateway-1', name: 'Azhiyur', label: 'Gateway 1' },
  { id: 'gateway-2', name: 'Athinhal', label: 'Gateway 2' },
  { id: 'gateway-3', name: 'Alakkode', label: 'Gateway 3' },
] as const

export const albums = [
  ...gateways,
  { id: 'pre-finale', name: 'Pre-Finale', label: 'Pre-Finale' },
  { id: 'finale', name: 'Finale', label: 'Finale' },
] as const

export type AlbumId = typeof albums[number]['id']
export const albumById = (id: string) => albums.find(a => a.id === id)
export function photoPaths(album: AlbumId, id: string) {
  if (!albumById(album) || !/^[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid gallery photo')
  return { full: album + '/full/' + id + '.jpg', thumb: album + '/thumb/' + id + '.jpg' }
}
export const albumName = (album: typeof albums[number]) =>
  album.name === album.label ? album.name : album.label + ' · ' + album.name

export function photoSize(width: number, height: number, limit: number) {
  const scale = Math.min(1, limit / Math.max(width, height))
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}
