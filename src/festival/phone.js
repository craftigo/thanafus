// Keep the same anchors (and active route) for the desktop row and both phone pages.
export const phone = matchMedia('screen and (max-width:729px), screen and (max-width:1000px) and (max-height:520px)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export function attachDock(dock) {
 const pages = [...dock.querySelectorAll('.navGroup')]
 const viewport = dock.querySelector('.navWindow')
 const toggle = dock.querySelector('.navSwitch')
 let current = 0, gesture, suppressClick = false, wheelTime = -Infinity, wheelDistance = 0, wheeled = false
 function place(next, direction = -1, travel = 0) {
  const width = viewport.clientWidth
  const offset = next === current ? 0 : direction * width
  for (const [index, page] of pages.entries()) {
   const start = (index === current ? 0 : -direction * width) + travel
   const end = index === next ? 0 : (offset || -direction * width)
   page.getAnimations().forEach(animation => animation.cancel())
   page.style.transform = phone.matches ? 'translateX('+end+'px)' : ''
   page.inert = phone.matches && index !== next
   if (phone.matches && (offset || travel) && !reduced.matches) {
    page.animate([{transform:'translateX('+start+'px)'},{transform:'translateX('+end+'px)'}],
     {duration:270,easing:'cubic-bezier(.2,.75,.26,1)'})
   }
  }
  current = next
  dock.dataset.page = String(next)
  toggle.setAttribute('aria-label',next ? 'Show Teams, Scoreboard, Results and Candidate' : 'Show Downloads, Gallery, About and Contact')
 }
 const change = direction => place(1-current, direction)
 let previousRoute
 function sync() {
  // A background data refresh can re-render the same page during a swipe.
  if(previousRoute===location.href)return
  previousRoute=location.href
  gesture = null
  const active = pages.findIndex(p=>p.querySelector('[aria-current]'))
  place(active < 0 ? 0 : active)
 }
 phone.addEventListener('change',()=>{previousRoute=undefined;sync()})
 new ResizeObserver(()=>{if(!gesture)place(current)}).observe(viewport)
 toggle.onclick=()=>change(current ? 1 : -1)
 // Keep the pointer on the original link. Moving its implicit touch capture
 // to the dock mid-drag fires a bubbling lostpointercapture on that link.
 dock.addEventListener('pointerdown',e=>{
  if(!phone.matches || !e.isPrimary || e.button!==0)return
  suppressClick=false
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,width:viewport.clientWidth,target:e.target}
  if(!e.target.hasPointerCapture(e.pointerId))e.target.setPointerCapture(e.pointerId)
 })
 function measure(e){
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(!gesture.drag){
   if(Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)){
    suppressClick=true
    gesture=null
    return
   }
   if(Math.abs(dx)<7)return
   gesture.drag=true
   suppressClick=true
   pages.forEach(p=>p.getAnimations().forEach(a=>a.cancel()))
  }
  gesture.dx=Math.max(-gesture.width,Math.min(gesture.width,dx))
 }
 dock.addEventListener('pointermove',e=>{
  if(!gesture || e.pointerId!==gesture.id)return
  measure(e)
  if(!gesture?.drag)return
  const {dx,width}=gesture
  pages[current].style.transform='translateX('+dx+'px)'
  pages[1-current].style.transform='translateX('+(dx+(dx<0?width:-width))+'px)'
 })
 function finish(e){
  if(!gesture || e.pointerId!==gesture.id)return
  if(e.type==='lostpointercapture' && e.target!==gesture.target)return
  // Quick flicks can end before a browser delivers the last pointermove.
  if(e.type==='pointerup')measure(e)
  const drag=gesture
  gesture=null
  if(!drag?.drag)return
  const {dx,width}=drag
  const swap=e.type==='pointerup' && Math.abs(dx)>=Math.min(36,width*.11)
  place(swap?1-current:current,dx<0?-1:1,dx)
 }
 dock.addEventListener('pointerup',finish)
 dock.addEventListener('pointercancel',finish)
 dock.addEventListener('lostpointercapture',finish)
 dock.addEventListener('click',e=>{
  if(suppressClick && e.detail){e.preventDefault();e.stopPropagation();suppressClick=false}
 },true)
 dock.addEventListener('dragstart',e=>{if(phone.matches)e.preventDefault()})
 dock.addEventListener('wheel',e=>{
  if(!phone.matches || gesture || Math.abs(e.deltaX)<=Math.abs(e.deltaY))return
  e.preventDefault()
  const now=performance.now()
  if(now-wheelTime>180){wheelDistance=0;wheeled=false}
  wheelTime=now
  wheelDistance+=e.deltaX*(e.deltaMode===1 ? 16 : e.deltaMode===2 ? viewport.clientWidth : 1)
  if(!wheeled && Math.abs(wheelDistance)>=12){
   change(wheelDistance>0?-1:1)
   wheeled=true
  }
 },{passive:false})
 dock.addEventListener('keydown',e=>{
  if(!phone.matches || !['ArrowRight','ArrowLeft'].includes(e.key))return
  e.preventDefault()
  const dir=e.key==='ArrowRight'?1:-1
  change(-dir)
  pages[current].querySelector(dir>0?'a:first-child':'a:last-child').focus({preventScroll:true})
 })
 return sync
}

// A top-bound notebook on phones. It uses the same form and result nodes as
// the desktop spread, so changing orientation keeps the search and the record.
export function createPhoneBook(book, busy) {
 const q = selector => book.querySelector(selector)
 const left=q('.folioLeft'), card=q('.chestCard')
 const cover=q('.binding'), art=q('.chestArt'), tabs=q('.bookTabs')
 const buttons=[...tabs.querySelectorAll('button')]
 const paper=q('.mobileLeaf')
 let results=false, motion, gesture
 const hasRecord=()=>book.classList.contains('hasRecord')

 function cancel(){
  if(motion){ motion.onfinish=null; motion.cancel(); motion=null }
  book.classList.remove('flipping')
  paper.hidden=true
 }
 function sync(open) {
  cancel()
  if(!hasRecord() || !open)results=false
  const single=phone.matches
  if(single && art.parentElement!==card)card.prepend(art)
  if(!single && art.parentElement!==left)left.querySelector('.folioGates').before(art)
  const profile=single && hasRecord() && !results
  book.classList.toggle('onProfile',profile)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(results))))
  tabs.inert=!single || !open || !hasRecord()
  left.inert=!open || (single && !profile)
  card.inert=!open || profile
 }
 function animate(node, backwards, duration, done){
  const frames=[
   {transform:'perspective(1650px) rotateX(0deg)',offset:0},
   {transform:'perspective(1650px) rotateX(14deg)',offset:.18},
   {transform:'perspective(1650px) rotateX(61deg)',offset:.47},
   {transform:'perspective(1650px) rotateX(106deg)',offset:.67},
   {transform:'perspective(1650px) rotateX(177deg)',offset:1}
  ]
  motion=node.animate(frames,{duration,easing:'cubic-bezier(.34,.04,.25,1)',direction:backwards?'reverse':'normal',fill:'both'})
  motion.onfinish=done
 }
 function play(direction,done){
  cancel()
  results=false
  const closing=direction==='close'
  left.style.visibility=hasRecord()?'visible':'hidden'
  book.classList.toggle('onProfile',hasRecord())
  tabs.inert=true
  if(direction==='next'){
   paper.hidden=false
   animate(paper,false,565,done)
  }else{
   cover.style.visibility='visible'
   cover.style.zIndex='7'
   animate(cover,closing,825,done)
  }
 }
 function show(toResults){
  if(!phone.matches || !hasRecord() || busy() || motion || results===toResults)return
  results=toResults
  const finish=()=>{
   sync(true)
   buttons[Number(results)].focus({preventScroll:true})
  }
  if(scrollY>0)window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'})
  if(reduced.matches){finish();return}
  book.classList.add('flipping')
  left.inert=card.inert=true
  animate(left,!results,670,finish)
 }
 buttons.forEach((b,i)=>b.onclick=()=>show(i===1))
 q('.mobileResults').onclick=()=>show(true)
 // Let tall pages scroll normally. At a page boundary an upward swipe
 // advances the book, and a downward swipe returns to the profile.
 book.addEventListener('touchstart',e=>{
  gesture=null
  if(!phone.matches || busy() || motion || e.touches.length!==1 || e.target.closest('a,button,input,video'))return
  const {clientX:x,clientY:y}=e.touches[0]
  const closed=!book.classList.contains('unbound')
  if(!closed && !hasRecord())return
  const visibleBottom=document.querySelector('.quickNav').getBoundingClientRect().top
  const rect=book.getBoundingClientRect()
  const top=document.querySelector('#sitebar').getBoundingClientRect().bottom
  if(!closed && (results ? rect.top<top-6 : rect.bottom>visibleBottom+10))return
  gesture={x,y,closed}
 },{passive:true})
 book.addEventListener('touchmove',e=>{
  if(!gesture || e.touches.length!==1){gesture=null;return}
  const dx=e.touches[0].clientX-gesture.x,dy=e.touches[0].clientY-gesture.y
  if(Math.abs(dy)<8)return
  if(Math.abs(dx)>Math.abs(dy) || (results && !gesture.closed ? dy<0 : dy>0)){gesture=null;return}
  if(e.cancelable)e.preventDefault()
  if(Math.abs(dy)>48){
   const {closed}=gesture
   gesture=null
   if(closed)cover.click()
   else show(!results)
  }
 },{passive:false})
 return {play,sync,cancel,focus(){
  if(phone.matches && hasRecord())buttons[Number(results)].focus({preventScroll:true})
  else q('#chestTitle').focus({preventScroll:true})
 }}
}
