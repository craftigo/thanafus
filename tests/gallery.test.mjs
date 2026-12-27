import test from 'node:test'
import { galleryBucket, readFolder, savePhotoPair, deletePhotoPair } from '../src/lib/galleryStorage.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { albumById, albums, gateways, galleryGroups, galleryGroupById, galleryComingSoon, groupForAlbum, albumName, photoPaths, photoSize } from '../src/lib/galleryFolders.ts'

const id = 'f4ad67e2-e3b9-439e-8b98-ce2640f05b06'

test('Finale and both direct links require explicit approval while gateways stay open', () => {
  for (const path of ['finale', 'hifz-finale', 'dawa-finale']) {
    for (const state of [null, undefined, false, 'true', 1]) assert.equal(galleryComingSoon(path, state), true)
    assert.equal(galleryComingSoon(path, true), false)
  }
  for (const path of ['pre-finale', 'gateways', 'gateway-1', 'gateway-2', 'gateway-3', 'legacy-album']) {
    assert.equal(galleryComingSoon(path), false)
  }
})

test('Public folders and media upload destinations match', () => {
  assert.deepEqual(gateways.map(albumName), ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode'])
  assert.deepEqual(galleryGroups.map(g => g.name), ['Pre-Finale','Finale'])
  assert.equal(galleryGroupById('gateways'), galleryGroupById('pre-finale'))
  assert.equal(galleryGroupById('pre-finale').albums, gateways)
  assert.deepEqual(galleryGroupById('finale').albums.map(albumName), ['Hifz Finale','Da’wa Finale'])
  assert.deepEqual(galleryGroups.flatMap(g => g.albums), albums)
  assert.deepEqual(albums.map(a => a.id), ['gateway-1','gateway-2','gateway-3','hifz-finale','dawa-finale'])
  for (const group of galleryGroups) {
    assert.equal(albumById(group.id), undefined)
    assert.throws(() => photoPaths(group.id, id))
    for (const a of group.albums) {
      assert.equal(albumById(a.id), a)
      assert.equal(groupForAlbum(a.id), group)
    }
  }
  assert.equal(albumById('gateways'), undefined)
})

test('Thumbnails and downloads stay in their selected gallery folder', () => {
  const all = albums.flatMap(({id: folder}) => {
    const paths = photoPaths(folder, id)
    assert.equal(paths.full, folder + '/full/' + id + '.jpg')
    assert.equal(paths.thumb, folder + '/thumb/' + id + '.jpg')
    return [paths.full, paths.thumb]
  })
  assert.equal(new Set(all).size, 10)
  const sql = readFileSync(new URL('../supabase/festival_gallery.sql', import.meta.url), 'utf8')
  const rules = [...sql.split('create policy "Festival gallery publish"')[1]
    .matchAll(/bucket_id = '([^']+)' and name ~ '([^']+)'/g)]
  assert.equal(rules.length, 2)
  for (const [_, bucketName, rule] of rules) {
    const allowed = new RegExp(rule)
    for (const path of all) assert.equal(allowed.test(path), bucketName === galleryBucket(path.split('/')[0]))
    for (const stage of galleryGroups) assert.equal(allowed.test(stage.id + '/full/' + id + '.jpg'), false)
  }
  assert.throws(() => photoPaths('gateway-4', id))
  assert.throws(() => photoPaths('hifz-finale', '../pre-finale'))
})

test('Large uploads keep their aspect ratio and small photos are never upscaled', () => {
  assert.deepEqual(photoSize(4000, 3000, 2560), [2560,1920])
  assert.deepEqual(photoSize(3000, 4000, 640), [480,640])
  assert.deepEqual(photoSize(320, 320, 640), [320,320])
})

// An isolated storage adapter exercises the same calls used in both public and staff views.
function bucket() {
  const files = new Map()
  return {
    files,
    async upload(path, photo) {
      files.set(path, photo)
      return { error: null }
    },
    async list(folder, { offset, limit }) {
      const data = [...files.keys()].filter(key => key.startsWith(folder + '/'))
        .slice(offset, offset + limit).map(key => ({ name: key.split('/').pop() }))
      return { data }
    },
    getPublicUrl(path) { return { data: { publicUrl: 'https://example.test/' + path } } },
    async createSignedUrls(paths, expiresIn) {
      assert.ok(expiresIn > 0 && expiresIn <= 1800)
      return { data: paths.map(path => ({ path, signedUrl: 'https://example.test/' + path + '?signed=1' })).reverse() }
    },
    async remove(paths) { return { data: paths.filter(path => files.delete(path)) } },
  }
}

test('Publishing makes the preview and its matching download available in only the chosen album', async () => {
  const store = bucket()
  const image = new Blob(['full']), preview = new Blob(['thumbnail'])
  await savePhotoPair(store, 'hifz-finale', id, image, preview)
  const [photo] = await readFolder(store, 'hifz-finale', 0)
  assert.equal(new URL(photo.url).search, '?signed=1')
  assert.equal(new URL(photo.thumb).search, '?signed=1')
  assert.equal(store.files.get(new URL(photo.url).pathname.slice(1)), image)
  assert.equal(store.files.get(new URL(photo.thumb).pathname.slice(1)), preview)
  assert.deepEqual(await readFolder(store, 'gateway-1', 0), [])
  assert.deepEqual(await readFolder(store, 'dawa-finale', 0), [])
  await deletePhotoPair(store, 'hifz-finale', id)
  assert.equal(store.files.size, 0)
})

test('Finale cannot fall back to a public photo URL when access is denied', async () => {
  const store = bucket()
  store.createSignedUrls = async () => ({ error: new Error('Access denied') })
  await savePhotoPair(store, 'dawa-finale', id, new Blob(), new Blob())
  await assert.rejects(readFolder(store, 'dawa-finale', 0), /Access denied/)
  await savePhotoPair(store, 'gateway-1', id, new Blob(), new Blob())
  assert.equal((await readFolder(store, 'gateway-1', 0)).length, 1)
})

test('A failed thumbnail upload rolls back the full photo', async () => {
  const store = bucket()
  const original = store.upload
  store.upload = async (path, blob) => path.includes('/thumb/')
    ? { error: new Error('failed preview') } : original(path, blob)
  await assert.rejects(savePhotoPair(store, 'dawa-finale', id, new Blob(), new Blob()), /failed preview/)
  assert.equal(store.files.size, 0)
})

test('An upload rejection never publishes the thumbnail or shows a false removal success', async () => {
  const store = bucket()
  store.upload = async () => ({ error: new Error('rejected') })
  await assert.rejects(savePhotoPair(store, 'gateway-2', id, new Blob(), new Blob()), /rejected/)
  assert.deepEqual(await readFolder(store, 'gateway-2', 0), [])
  await assert.rejects(deletePhotoPair(store, 'gateway-2', id), /Could not remove/)
})
