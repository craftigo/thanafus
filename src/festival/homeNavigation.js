// A shared section link still opens that section. Only an explicit refresh
// of the home document should start over at the festival gates.
export const homeSections = ['theme','route','programs','standings-home','festival','footer']

export function prepareHomeReload(win) {
  const entry = win.performance.getEntriesByType('navigation')[0]
  const reload = entry ? entry.type === 'reload' : win.performance.navigation?.type === 1
  if (!reload) return

  const {hash, pathname} = win.location
  const route = (hash.slice(1) || pathname).split('?')[0].replace(/^\/+|\/+$/g,'')
  if (!['','home','gateways','finale','events',...homeSections].includes(route)) return

  // Replace the old fragment before inserting the section IDs. Otherwise
  // native fragment navigation and the router can both scroll to #route.
  const {history} = win
  const previous = history.scrollRestoration
  if (previous === 'auto') {
    history.scrollRestoration = 'manual'
    const restore = () => { history.scrollRestoration = previous }
    if (win.document.readyState === 'complete') win.requestAnimationFrame(restore)
    else win.addEventListener('pageshow',restore,{once:true})
  }
  if ((hash || pathname !== '/') && hash !== '#gateways') {
    history.replaceState(history.state,'','#gateways')
  }
  win.scrollTo({top:0,left:0,behavior:'instant'})
}
