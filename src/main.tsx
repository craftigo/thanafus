// Load one of three documents: the venue TV display, the authenticated workspace,
// or the illustrated public site. Each has its own global CSS and lifecycle.
const path = location.pathname
if (/^\/tv\/standings(?:\/|$)/.test(path)) {
  void import('./tv/standingsBoard')
} else if (/^\/tv(?:\/|$)/.test(path)) {
  void import('./tv/tv')
} else if (/^\/(admin|leader|judge|media|coordinator|participant|letters)(?:\/|$)/.test(path)) {
  void import('./dashboard')
} else {
  void import('./festival/explorer.js')
}
