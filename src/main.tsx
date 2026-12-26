// Load one of three documents: the venue TV display, the authenticated workspace,
// or the illustrated public site. Each has its own global CSS and lifecycle.
const path = location.pathname
if (/^\/champions(?:\/|$)/.test(path)) {
  // Junior and Senior champions, with the ranking under each.
  void import('./tv/champions')
} else if (/^\/posters(?:\/|$)/.test(path)) {
  // The General-category prize posters, open to everyone.
  void import('./posters/posters')
} else if (/^\/trophy(?:\/|$)/.test(path)) {
  // The pavilion desk that hands out the trophies for published places.
  void import('./tv/trophyDesk')
} else if (/^\/tv\/standings(?:\/|$)/.test(path)) {
  void import('./tv/standingsBoard')
} else if (/^\/tv\/programs(?:\/|$)/.test(path)) {
  void import('./tv/tv')
} else if (/^\/tv\/?$/.test(path)) {
  // The front door alternates the standings and the program board, because the
  // venue TVs are already pointed at /tv. ?view= pins one board instead.
  const view = new URLSearchParams(location.search).get('view')
  if (view === 'programs') void import('./tv/tv')
  else if (view) void import('./tv/standingsBoard')
  else void import('./tv/tvStage')
} else if (/^\/tv\/\d+\/?$/.test(path)) {
  // Stage screens already set up on the venue TVs keep the program board.
  void import('./tv/tv')
} else if (/^\/(admin|leader|judge|media|coordinator|participant|letters)(?:\/|$)/.test(path)) {
  void import('./dashboard')
} else {
  void import('./festival/explorer.js')
}
