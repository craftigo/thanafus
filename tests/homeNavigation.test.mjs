import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareHomeReload } from '../src/festival/homeNavigation.js'

function preview(path, type='reload') {
  const location = new URL(path,'https://festival.example/')
  const calls = []
  const history = {
    state: {key:1}, scrollRestoration:'auto',
    replaceState(state,title,href) {
      assert.equal(state,this.state)
      location.href=new URL(href,location).href
    }
  }
  const win = {
    history, location, document:{readyState:'interactive'},
    performance:{getEntriesByType:()=>[{type}]},
    addEventListener(name,fn){ if(name==='pageshow') this.show=fn },
    scrollTo(opts){calls.push(opts)}
  }
  prepareHomeReload(win)
  return {win,calls}
}

test('refreshing the homepage starts at the gates and preserves the URL query',()=>{
  for(const path of ['/', '/#gateways','/#route','/?lang=ml#theme','/#programs','/#standings-home','/#festival','/#footer','/finale']){
    const {win,calls}=preview(path)
    assert.deepEqual(calls,[{top:0,left:0,behavior:'instant'}])
    assert.equal(win.location.hash,path==='/'?'':'#gateways')
    assert.equal(win.location.search,path.includes('lang=ml')?'?lang=ml':'')
    assert.equal(win.history.scrollRestoration,'manual')
    win.show()
    assert.equal(win.history.scrollRestoration,'auto')
  }
})
test('opening a section link, Back, and reloading a specific record keep their destination',()=>{
  for(const [path,type] of [['/#route','navigate'],['/#festival','back_forward'],['/#candidate'],['/#candidate/TEST'],['/#programs/TF-04'],['/#results'],['/#teams'],['/login']]){
    const {win,calls}=preview(path,type)
    assert.equal(win.location.pathname+win.location.hash,path)
    assert.equal(calls.length,0)
    assert.equal(win.history.scrollRestoration,'auto')
  }
})
