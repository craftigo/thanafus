import { supabase } from '@/utils/supabase'

/**
 * Student photos live in their own table, not in the shared payload.
 *
 * The shared row is one jsonb document that every screen reads. It used to carry every
 * student photo as base64, which was 99% of its 8 MB and what pushed the read past the
 * database's statement timeout. Now a screen asks for one college's photos when it needs
 * them, this page keeps them in memory for the rest of the load, and a photo is written
 * to its own row instead of back into the document.
 *
 * Nothing here touches the browser's saved copy: a photo is fetched again on the next
 * page load, so the saved copy stays small enough to be written every time.
 */

export type CollegePhotoMap = Record<string, string>

/** Photos read during this page load, one entry per college. Memory only. */
const collegeCache = new Map<string, CollegePhotoMap>()
const collegeInFlight = new Map<string, Promise<CollegePhotoMap | null>>()
/**
 * How many times a college's read has failed. One failure is a spike, so the next call
 * tries again; only after a second failure is the college left alone for this page load.
 */
const collegeFailures = new Map<string, number>()
const MAX_COLLEGE_ATTEMPTS = 2
const participantInFlight = new Map<string, Promise<string | null>>()

/** Photos this page knows are already stored, so a write is never repeated for them. */
const storedPhotos = new Map<string, string>()

export function cachedCollegePhotos(collegeId: string): CollegePhotoMap | undefined {
  return collegeCache.get(collegeId)
}

export function cachedPhoto(participantId: string): string | undefined {
  return storedPhotos.get(participantId)
}

export function isPhotoStored(participantId: string, photo: string): boolean {
  return Boolean(photo) && storedPhotos.get(participantId) === photo
}

export function markPhotoStored(participantId: string, photo: string): void {
  if (participantId && photo) storedPhotos.set(participantId, photo)
}

export function rememberCollegePhotos(collegeId: string, photos: CollegePhotoMap): void {
  collegeCache.set(collegeId, photos)
  for (const [id, photo] of Object.entries(photos)) markPhotoStored(id, photo)
}

/** One college's photos, from memory when this page already read them. */
export async function fetchCollegePhotos(
  collegeId: string,
  force = false,
): Promise<CollegePhotoMap | null> {
  if (!supabase || !collegeId) return null
  if (!force) {
    const cached = collegeCache.get(collegeId)
    if (cached) return cached
    if ((collegeFailures.get(collegeId) ?? 0) >= MAX_COLLEGE_ATTEMPTS) return null
  }
  const running = collegeInFlight.get(collegeId)
  if (running) return running

  const run = (async (): Promise<CollegePhotoMap | null> => {
    try {
      const { data, error } = await supabase.rpc('college_photos', { p_college_id: collegeId })
      if (error) {
        collegeFailures.set(collegeId, (collegeFailures.get(collegeId) ?? 0) + 1)
        console.warn('[Photos] college_photos failed:', error.message || error.code, collegeId)
        return null
      }
      const photos =
        data && typeof data === 'object' && !Array.isArray(data) ? (data as CollegePhotoMap) : {}
      rememberCollegePhotos(collegeId, photos)
      collegeFailures.delete(collegeId)
      return photos
    } catch (err) {
      collegeFailures.set(collegeId, (collegeFailures.get(collegeId) ?? 0) + 1)
      console.warn('[Photos] college_photos exception:', err)
      return null
    } finally {
      collegeInFlight.delete(collegeId)
    }
  })()

  collegeInFlight.set(collegeId, run)
  return run
}

/** One student's photo, for a page that shows a single person (candidate page, ID card). */
export async function fetchParticipantPhoto(participantId: string): Promise<string | null> {
  if (!supabase || !participantId) return null
  const known = storedPhotos.get(participantId)
  if (known) return known
  const running = participantInFlight.get(participantId)
  if (running) return running

  const run = (async (): Promise<string | null> => {
    try {
      const { data, error } = await supabase.rpc('participant_photo', {
        p_participant_id: participantId,
      })
      if (error) {
        console.warn('[Photos] participant_photo failed:', error.message || error.code, participantId)
        return null
      }
      const photo = typeof data === 'string' ? data : null
      if (photo) markPhotoStored(participantId, photo)
      return photo
    } catch (err) {
      console.warn('[Photos] participant_photo exception:', err)
      return null
    } finally {
      participantInFlight.delete(participantId)
    }
  })()

  participantInFlight.set(participantId, run)
  return run
}

/** Writes one photo to its own row. Never part of the shared payload. */
export async function saveParticipantPhoto(
  participantId: string,
  collegeId: string,
  photo: string,
): Promise<boolean> {
  if (!supabase || !participantId || !photo) return false
  try {
    const { error } = await supabase.rpc('save_participant_photo', {
      p_participant_id: participantId,
      p_college_id: collegeId,
      p_photo: photo,
    })
    if (error) {
      console.warn('[Photos] save_participant_photo failed:', error.message || error.code, participantId)
      return false
    }
    markPhotoStored(participantId, photo)
    const cached = collegeCache.get(collegeId)
    if (cached) collegeCache.set(collegeId, { ...cached, [participantId]: photo })
    return true
  } catch (err) {
    console.warn('[Photos] save_participant_photo exception:', err)
    return false
  }
}

/** Forget what this page knows about a college, so the next read goes to the database. */
export function forgetCollegePhotos(collegeId: string): void {
  collegeCache.delete(collegeId)
  collegeFailures.delete(collegeId)
}
