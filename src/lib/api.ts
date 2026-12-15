const RAW_API_URL = import.meta.env.VITE_API_URL || 'https://thanafus.onrender.com/api'

export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '')

export async function checkRenderBackendHealth(): Promise<{
  ok: boolean
  service?: string
  supabase?: string
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}
