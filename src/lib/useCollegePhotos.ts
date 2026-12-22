import { useEffect } from 'react'
import { useFestStore } from '@/store/useFestStore'

/**
 * Ask for the photos of the colleges a screen is showing.
 *
 * Photos are not part of the shared payload any more; they are read one college at a
 * time when a screen needs them, and kept in memory for the rest of the page load. So a
 * screen calls this with the colleges it draws, and the same list on a re-render costs
 * nothing.
 */
export function useCollegePhotos(collegeIds: (string | undefined | null)[]): void {
  const ensurePhotosForColleges = useFestStore((s) => s.ensurePhotosForColleges)
  const key = [...collegeIds].filter((id): id is string => Boolean(id)).sort().join(',')
  useEffect(() => {
    if (!key) return
    void ensurePhotosForColleges(key.split(','))
  }, [key, ensurePhotosForColleges])
}
