// Load the illustrated site and the authenticated workspace in separate documents.
// Each has its own global CSS and animation lifecycle.
if (/^\/(admin|leader|judge|media|coordinator|participant|letters|tv)(?:\/|$)/.test(location.pathname)) {
  void import('./dashboard')
} else {
  void import('./festival/explorer.js')
}
// Load the illustrated site and the authenticated workspace in separate documents.
// Each has its own global CSS and animation lifecycle.
if (/^\/(admin|leader|judge|media|coordinator|participant)(?:\/|$)/.test(location.pathname)) {
  void import('./dashboard')
} else {
  void import('./festival/explorer.js')
}
