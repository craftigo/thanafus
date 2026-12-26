import test from 'node:test'
import assert from 'node:assert/strict'
import { GATEWAYS } from '../src/utils/gateways.ts'
import { programPlaces, restorePublicationOrder } from '../src/utils/resultPublication.ts'
import { publishedResults, findResults, gatewayResults } from '../src/festival/resultFeed.ts'

const colleges = [
  {id:'a',district:GATEWAYS[0],name:'North Hill College',code:'N01'},
  {id:'b',district:GATEWAYS[1],name:'Academy of Arts',code:'ART02'},
]
const order = n => Object.fromEntries(GATEWAYS.map(g=>[g,n]))
const events = [
  {id:'early',title:'Qiraath',code:'TF-01',resultsPublished:true,resultOrderByGateway:order(1)},
  {id:'latest',title:'Arabic Speech',code:'TF-07',resultsPublished:true,resultOrderByGateway:order(3)},
  {id:'other',title:'Recitation',code:'TF-18',resultsPublished:true,resultOrderByGateway:order(2)},
  {id:'hidden',title:'Drawing',code:'TF-19',resultsPublished:false,resultOrderByGateway:order(5)},
  {id:'empty',title:'Calligraphy',code:'TF-20',resultsPublished:true,resultOrderByGateway:order(6)},
]
const entry = (eventId,collegeId,position,status='published') => ({eventId,collegeId,position,status,totalScore:90})
const scores = [
  entry('early','a',1),entry('other','b',1),entry('hidden','a',1),entry('empty','a',1,'draft'),
  entry('latest','b',1),entry('latest','a',3),entry('latest','a',2),entry('latest','a',1),
  entry('latest','a',1,'locked'),entry('latest','a',2,'submitted'),
]
const ids = list => list.map(item=>item.event.id)

test('Most recent publication leads, independent of program codes, score order and unpublished data',()=>{
  const results = publishedResults(events,scores,colleges)
  assert.deepEqual(ids(results),['latest','other','early'])
  assert.deepEqual(results[0].groups.map(g=>g.entries.map(e=>e.score.position)),[[1,2,3],[1]])
  assert.deepEqual(ids(publishedResults(events.map(e=>({...e,resultsPublished:false})),scores,colleges)),[])
  const republished = events.map(e=>e.id==='early'?{...e,resultOrderByGateway:order(4)}:e)
  assert.equal(publishedResults(republished,scores,colleges)[0].event.id,'early')
})

test('Results search combines gateway and published program, code or college matches',()=>{
  const results = publishedResults(events,scores,colleges)
  assert.deepEqual(ids(findResults(results,-1,'tf 07')),['latest'])
  assert.deepEqual(ids(findResults(results,1,'ARABIC SPEECH')),['latest'])
  assert.deepEqual(ids(findResults(results,-1,'north hill')),['latest','early'])
  assert.deepEqual(ids(findResults(results,0,'ART02')),[])
  assert.deepEqual(ids(findResults(results,1,'ART02')),['latest','other'])
  assert.deepEqual(findResults(results,-1,'Drawing'),[])
  assert.deepEqual(findResults(results,2),[])
})

test('Old publication order can be read without using draft versions or inferring missing medals',()=>{
  const old = events.map(e=>({...e,resultOrderByGateway:undefined}))
  const versions = [
    {eventId:'early',reason:'Unpublished results for review'},
    {eventId:'other',reason:'Published official results'},
    {eventId:'early',reason:'Published official results'},
  ]
  const rows = publishedResults(old,[entry('early','a',2),entry('other','a',3),entry('other','a',3)],colleges,versions)
  assert.deepEqual(ids(rows),['other','early'])
  assert.deepEqual(rows[0].groups[0].entries.map(e=>e.score.position),[3,3])
})

test('All gateways show their own newest program, including when one gateway is still empty',()=>{
  const published = events.map(e=>e.id==='latest'?{...e,resultOrderByGateway:{[GATEWAYS[0]]:8,[GATEWAYS[1]]:1}}:e)
  const rows = publishedResults(published,scores,colleges)
  assert.deepEqual(gatewayResults(rows).map(f=>ids(f.items)),[['latest','early'],['other','latest'],[]])
  assert.deepEqual(gatewayResults(rows,1).map(f=>ids(f.items)),[['other','latest']])
  assert.deepEqual(gatewayResults(rows,2)[0].items,[])
  assert.deepEqual(gatewayResults([]).map(f=>f.items),[[],[],[]])
  const completed = publishedResults(published,[...scores,{...entry('early','a',3),gateway:GATEWAYS[2]}],colleges)
  assert.deepEqual(gatewayResults(completed).map(f=>f.items[0].event.id),['latest','other','early'])
})

test('A stale published score cannot show under a withdrawn gateway or an unpublished program',()=>{
  const released = events.map(e=>e.id==='latest'?{...e,publishedGateways:[GATEWAYS[1]]}:e)
  const rows = publishedResults(released,scores,colleges)
  assert.deepEqual(gatewayResults(rows,0).map(f=>ids(f.items)),[['early']])
  assert.deepEqual(gatewayResults(rows,1).map(f=>ids(f.items)),[['latest','other']])
  assert.deepEqual(findResults(rows,-1,'drawing'),[])
  assert.equal(gatewayResults(rows,0,'TF-07')[0].items.length,0)
})

test('Search finds the matching student, chest, team and unplaced entry without fabricating a place',()=>{
  const people = [{id:'p',fullName:'Example Student',chestNumber:'23456'}]
  const rows = publishedResults(events,[...scores,{...entry('latest','a',undefined),participantIds:['p'],teamName:'TESTTEAM',codeLetter:'ENTRYX'}],colleges,[],people)
  for (const query of ['example student','23456','testteam','ENTRYX']) {
    const {group} = gatewayResults(rows,0,query)[0].items[0]
    assert.equal(group.entries.length,1)
    assert.equal(group.entries[0].score.position,undefined)
    assert.equal(group.matchesOnly,true)
  }
  assert.equal(gatewayResults(rows,0,'TF-07')[0].items[0].group.entries.length,4)
  assert.deepEqual(findResults(rows,-1,'--'),[])
})

test('Legacy publication history for one gateway does not reorder another gateway',()=>{
  const versions = [
    {eventId:'latest',reason:'Published official results for '+GATEWAYS[1]},
    {eventId:'early',reason:'Published official results for '+GATEWAYS[0]},
    {eventId:'latest',reason:'Published official results for '+GATEWAYS[0]},
  ]
  const rows = publishedResults(events.map(e=>({...e,resultOrderByGateway:undefined})),scores,colleges,versions)
  assert.deepEqual(gatewayResults(rows).map(f=>ids(f.items)),[['early','latest'],['latest','other'],[]])
})

test('Existing history preserves newer gateway order and does not publish withdrawn data',()=>{
  const history = events.map(e=>({eventId:e.id,reason:'Published official results'}))
  const updated = restorePublicationOrder(events.map(e=>({...e,publishedGateways:[GATEWAYS[0],GATEWAYS[1]],
    resultOrderByGateway:{[GATEWAYS[0]]:10}})),history)
  assert.deepEqual(updated[0].resultOrderByGateway,{[GATEWAYS[0]]:10,[GATEWAYS[1]]:-1})
  assert.deepEqual(updated[3].resultOrderByGateway,{[GATEWAYS[0]]:10})
  assert.equal(updated[3].resultsPublished,false)
})

test('Publishing every gateway together gives each its own places and honors judge assignments',()=>{
  const program = GATEWAYS.flatMap(gateway=>[4,3,2,1].map(totalScore=>({
    id:gateway+totalScore,gateway,totalScore,
  }))).sort((a,b)=>b.totalScore-a.totalScore)
  const places = programPlaces(program,s=>s.gateway)
  for (const g of GATEWAYS) assert.deepEqual([4,3,2,1].map(n=>places.get(g+n)),[1,2,3,undefined])
  assert.equal(programPlaces([{id:'a',position:2,totalScore:1}],()=>GATEWAYS[0]).get('a'),2)
})
