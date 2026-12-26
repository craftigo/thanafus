import test from 'node:test'
import assert from 'node:assert/strict'

// Minimal browser events for the production dock controller, including the
// implicit capture of a touch on a nested link, absent on mouse pointers.
globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches:true })
globalThis.ResizeObserver = class { observe() {} }
globalThis.location = { href:'#candidate' }
const { attachDock, attachSearchDock, phone, pageCurl } = await import('../src/festival/phone.js')

test('Phone sheet curls from the free corner to the rings, never folding through itself',()=>{
  const {edge}=pageCurl(.5)
  assert.ok(edge[0][1]>edge[16][1])
  assert.ok(edge[8][1]>(edge[0][1]+edge[16][1])/2)
  let previous=pageCurl(0).edge
  assert.ok(previous.every(([,y])=>y===100))
  for(let i=1;i<=100;i++){
    const {edge,back}=pageCurl(i/100)
    edge.forEach(([,y],j)=>{
      assert.ok(y<=previous[j][1] && y>=0)
      assert.ok(back[j][1]<=y)
    })
    previous=edge
  }
  assert.ok(previous.every(([,y])=>y===0))
})

test('Chest search keeps navigation above the keyboard and resets on blur or leaving the book', t=>{
  const view = Object.assign(new EventTarget(), {height:630,offsetTop:0,scale:1})
  const scrolls = []
  const dock = {style:{},offsetHeight:73}
  const field = Object.assign(new EventTarget(), {
    form:{getBoundingClientRect:()=>({bottom:448,height:100})},
    getBoundingClientRect:()=>({bottom:382})
  })
  const previousWindow = globalThis.window
  globalThis.window = {visualViewport:view,innerHeight:630,scrollBy:({top})=>scrolls.push(top)}
  phone.matches = true
  const detach = attachSearchDock(field,dock)
  t.after(()=>{detach();globalThis.window=previousWindow})
  field.dispatchEvent(new Event('focus'))
  assert.equal(dock.style.bottom,'')
  assert.deepEqual(scrolls,[])
  view.height = 350
  view.dispatchEvent(new Event('resize'))
  assert.equal(dock.style.bottom,'280px')
  assert.deepEqual(scrolls,[181])
  view.offsetTop = 25
  view.dispatchEvent(new Event('scroll'))
  assert.equal(dock.style.bottom,'255px')
  assert.equal(scrolls.length,1)
  field.dispatchEvent(new Event('blur'))
  view.dispatchEvent(new Event('resize'))
  assert.equal(dock.style.bottom,'')
  field.dispatchEvent(new Event('focus'))
  assert.equal(dock.style.bottom,'255px')
  detach()
  view.dispatchEvent(new Event('resize'))
  assert.equal(dock.style.bottom,'')
})

function fixture(touch = true) {
  phone.matches = true
  location.href = '#candidate'
  const pages = ['#candidate','#contact'].map(href => ({
    style:{}, getAnimations:()=>[], querySelector:()=>location.href===href
  }))
  const toggle = { setAttribute(){} }
  const handlers = {}
  const dock = {
    dataset:{}, querySelectorAll:()=>pages,
    querySelector:selector=>selector==='.navSwitch' ? toggle : {clientWidth:280},
    addEventListener(type,fn){handlers[type]=fn},
    setPointerCapture(){assert.fail('Must not transfer implicit capture away from the touched link')}
  }
  let captured = touch
  const target = {hasPointerCapture:()=>captured,setPointerCapture(){captured=true}}
  const sync = attachDock(dock)
  sync()
  function send(type,x=150,y=20,extra={}){
    let blocked = false
    handlers[type]({type, target, isPrimary:true, button:0, pointerId:1,
      clientX:x, clientY:y, detail:1, preventDefault(){blocked=true},stopPropagation(){}, ...extra})
    return blocked
  }
  function check(page) {
    assert.equal(dock.dataset.page,String(page))
    assert.equal(pages[page].style.transform,'translateX(0px)')
    assert.deepEqual(pages.map(p=>p.inert),[!!page,!page])
  }
  return {send,check,sync,pages,toggle}
}

for(const touch of [true,false]){
  test((touch?'Touch':'Mouse')+' drag in either direction cycles four links without opening the touched link',()=>{
    const {send,check,sync,pages}=fixture(touch)
    check(0)
    for(const [i,dx] of [-90,90,90,-90].entries()){
      send('pointerdown')
      send('pointermove',150+dx)
      assert.equal(pages[i%2].style.transform,'translateX('+dx+'px)')
      sync() // same route refreshing in the middle of a drag
      send('pointerup',150+dx)
      send('lostpointercapture')
      assert.ok(send('click'))
      check(1-i%2)
      sync()
      check(1-i%2)
    }
    send('pointerdown')
    send('pointerup')
    assert.equal(send('click'),false)
  })
}

test('A short tap, vertical movement and cancelled drag do not switch pages. A fast flick does.',()=>{
  const {send,check}=fixture()
  send('pointerdown')
  send('pointerup',154)
  assert.equal(send('click'),false)
  send('pointerdown')
  send('pointermove',160,58)
  send('pointerup',200,70)
  check(0)
  send('pointerdown')
  send('pointermove',220)
  send('pointercancel')
  check(0)
  send('pointerdown')
  send('pointerup',100)
  check(1)
})

test('Trackpad motion advances once and desktop restores both sets of links',()=>{
  const {send,check,pages,sync,toggle}=fixture()
  for(let i=0;i<25;i++)send('wheel',0,0,{deltaX:2,deltaY:0,deltaMode:0})
  check(1)
  toggle.onclick()
  check(0)
  location.href='#contact'
  sync()
  check(1)
  phone.matches=false
  phone.dispatchEvent(new Event('change'))
  send('pointerdown')
  send('pointerup',0)
  assert.ok(pages.every(p=>!p.inert && p.style.transform===''))
})
