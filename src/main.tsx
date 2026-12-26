// Load one of three documents: the venue TV display, the authenticated workspace,
// or the illustrated public site. Each has its own global CSS and lifecycle.
const path = location.pathname
if (/^\/tv\/standings(?:\/|$)/.test(path)) {
  void import('./tv/standingsBoard')
} else if (/^\/tv\/programs(?:\/|$)/.test(path)) {
  void import('./tv/tv')
} else if (/^\/tv\/?$/.test(path)) {
  // The front door is the college standings board now.
  void import('./tv/standingsBoard')
} else if (/^\/tv\/\d+\/?$/.test(path)) {
  // Stage screens already set up on the venue TVs keep the program board.
  void import('./tv/tv')
} else if (/^\/(admin|leader|judge|media|coordinator|participant|letters)(?:\/|$)/.test(path)) {
  void import('./dashboard')
} else {
  void import('./festival/explorer.js')
}
