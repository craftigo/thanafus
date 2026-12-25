// Flip this to false to hide the public HomePage in production (while keeping localhost enabled).
export const HOME_PAGE_PUBLIC_ENABLED = true

export function isLocalHostEnvironment(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
}

export function isHomePageEnabled(): boolean {
  return HOME_PAGE_PUBLIC_ENABLED || isLocalHostEnvironment()
}
