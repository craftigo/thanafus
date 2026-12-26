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

// A phone keyboard can shrink the visible area without moving fixed elements.
export function attachSearchDock(field, dock) {
 const view = window.visualViewport
 if (!view) return () => {}
 function position(event) {
  if (!phone.matches || view.scale !== 1) {
   dock.style.bottom = ''
   return
  }
  const bottom = view.offsetTop + view.height
  const inset = Math.max(0, window.innerHeight - bottom)
  dock.style.bottom = inset ? inset + 'px' : ''
  // Only make room on focus or resize. Let the user scroll freely afterwards.
  if (event.type === 'scroll') return
  const limit = bottom - dock.offsetHeight - 10
  const form = (field.form || field).getBoundingClientRect()
  const target = form.height + 80 <= view.height - dock.offsetHeight ? form : field.getBoundingClientRect()
  if (target.bottom > limit) window.scrollBy({top:target.bottom - limit, behavior:'instant'})
 }
 function start(event) {
  view.addEventListener('resize', position)
  view.addEventListener('scroll', position)
  phone.addEventListener('change', position)
  position(event)
 }
 function stop() {
  view.removeEventListener('resize', position)
  view.removeEventListener('scroll', position)
  phone.removeEventListener('change', position)
  dock.style.bottom = ''
 }
 field.addEventListener('focus', start)
 field.addEventListener('blur', stop)
 return () => {
  stop()
  field.removeEventListener('focus', start)
  field.removeEventListener('blur', stop)
 }
}

// Positions are percentages of the sheet. The free corner lifts first, then
// the bend travels towards the rings. The back travels faster than the crease.
export function pageCurl(progress) {
 const p=Math.max(0,Math.min(1,progress))
 const lift=Math.sin(Math.PI*p)
 const edge=[],back=[]
 for(let i=0;i<=16;i++){
  const x=i/16
  const local=p+lift*(.28*(x-.5)-.065*Math.sin(Math.PI*x))
  const y=100*(1-local)
  edge.push([100*x,y])
  back.push([100*x,y-84*local-lift*6*x])
 }
 return {edge,back,lift}
}

function curlSheet(book,node,backwards,duration,done) {
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 100 100')
 svg.setAttribute('preserveAspectRatio','none')
 svg.setAttribute('aria-hidden','true')
 svg.setAttribute('class','paperCurl')
 svg.innerHTML=`<defs>
  <linearGradient id="curlPaper" gradientUnits="userSpaceOnUse">
   <stop stop-color="#e1b367"/>
   <stop offset=".09" stop-color="#ffedbf"/>
   <stop offset=".57" stop-color="#fff9e0"/>
   <stop offset=".81" stop-color="#fffdf4"/>
   <stop offset=".95" stop-color="#f6d594"/>
   <stop offset="1" stop-color="#c59451"/>
  </linearGradient></defs>
  <path fill="#47250f" opacity=".18"/>
  <path fill="#ffedc8" stroke="#64482c" stroke-width=".32"/>
  <path fill="url(#curlPaper)" stroke="#4b3726" stroke-width=".38"/>
  <path fill="none" stroke="#b47b32" stroke-width=".22" stroke-dasharray="1.3 1"/>
  <path fill="none" stroke="#fff9de" stroke-width=".5"/>`
 const gradient=svg.querySelector('linearGradient')
 const [shadow,leaf,fold,seam,shine]=svg.querySelectorAll('path')
 book.append(svg)
 const curve=(points,dy=0)=>points.map(([x,y])=>x+','+(y+dy).toFixed(2)).join(' ')
 let frame,start
 function draw(p){
  const {edge,back,lift}=pageCurl(p)
  node.style.clipPath='polygon(0 0,100% 0,'+edge.slice().reverse().map(([x,y])=>x+'% '+y.toFixed(2)+'%').join(',')+')'
  const bottom=curve(edge),rev=edge.slice().reverse()
  shadow.setAttribute('d','M'+bottom+' L'+curve(rev,6*lift)+' Z')
  leaf.setAttribute('d','M'+bottom+' L'+curve(rev,1.4*lift)+' Z')
  fold.setAttribute('d','M'+curve(back)+' L'+curve(rev)+' Z')
  seam.setAttribute('d','M'+curve(back.slice(1,-1),Math.min(2.2,24*p)))
  shine.setAttribute('d','M'+curve(edge.slice(1,-1),-1.1*lift))
  gradient.setAttribute('x1',String(50-20*lift))
  gradient.setAttribute('y1',String(back[8][1]))
  gradient.setAttribute('x2','50')
  gradient.setAttribute('y2',String(edge[8][1]))
  svg.style.opacity=String(Math.min(1,lift*12))
 }
 function tick(time){
  start??=time
  const t=Math.min(1,(time-start)/duration)
  if(t===1 || reduced.matches){done();return}
  const p=(1-Math.cos(t*Math.PI))/2
  draw(backwards?1-p:p)
  frame=requestAnimationFrame(tick)
 }
 draw(backwards?1:0)
 frame=requestAnimationFrame(tick)
 return ()=>{cancelAnimationFrame(frame);node.style.clipPath='';svg.remove()}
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
  if(motion){ motion(); motion=null }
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
  motion=curlSheet(book,node,backwards,duration,done)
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
