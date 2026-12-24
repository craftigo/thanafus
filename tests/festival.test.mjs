import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { chestNumber, scoreSummary } from '../src/festival/scores.ts'

test('QR payloads resolve the same chest number without following URLs',()=>{
  for(const raw of ['tf-7',' {"chestNumber":"TF-7"}','https://example.org/candidate/TF-7','https://example.org/#candidate/TF-7','https://example.org/candidate?chest=tf-7']){
    assert.equal(chestNumber(raw),'TF-7')
  }
  assert.equal(chestNumber('https://example.org/admin'),'')
  assert.equal(chestNumber('00123'),'00123')
  assert.equal(chestNumber(''),'')
})
const ev={id:'a',resultsPublished:true,criteria:[{maxScore:20},{maxScore:30}],pointsConfig:{first:5,gradeA:5}}
const reg={id:'r1',eventId:'a',status:'approved'}
const score={registrationId:'r1',eventId:'a',totalScore:40,criteriaScores:{skill:20,content:20},pointsAwarded:10,status:'published'}
test('published results only, for the correct entry and event',()=>{
  const rows=[{...score,registrationId:'r2'}, {...score,eventId:'other'}, {...score,status:'locked'},score]
  const summary=scoreSummary([reg],[ev],rows)
  assert.deepEqual([summary.count,summary.total,summary.average,summary.points,summary.percentage],[1,40,40,10,80])
  assert.equal(scoreSummary([reg],[{...ev,resultsPublished:false}],rows).count,0)
  assert.equal(scoreSummary([{...reg,status:'rejected'}],[ev],rows).count,0)
  assert.equal(scoreSummary([reg],[ev],[]).percentage,null)
})
test('grade and place points use the program maximum, including groups',()=>{
  const events=[ev,{...ev,id:'b',pointsConfig:{first:10,gradeA:5}}]
  const points={...score,totalScore:8,pointsAwarded:8,criteriaScores:{total:8}}
  const summary=scoreSummary([reg,{...reg,eventId:'b',id:'r2'}],events,
    [points,{...points,eventId:'b',registrationId:'r2',totalScore:10,pointsAwarded:10}])
  assert.deepEqual([summary.count,summary.max,summary.total,summary.average,summary.points,summary.percentage],[2,25,18,9,18,72])
})
test('a missing maximum is not reported as zero percent',()=>{
  assert.equal(scoreSummary([reg],[{...ev,criteria:[]}],[score]).percentage,null)
})

test('program totals count approved events and distinguish finished events from published marks',()=>{
  const events=['a','b','c','d','e','f'].map((id,i)=>({...ev,id,resultsPublished:id==='a',
    status:['completed','ongoing','pending_results','completed','upcoming','upcoming'][i]}))
  const regs=events.map(({id})=>({...reg,id:'r'+id,eventId:id}))
  const slots=[{eventId:'e',gateway:'north',status:'completed'},{eventId:'e',gateway:'south',status:'scheduled'}]
  const rows=[...regs,{...reg,id:'other',eventId:'f'}, {...reg,eventId:'unknown'},
    {...reg,status:'rejected',eventId:'b'}]
  const result=scoreSummary(rows,events,[{...score,registrationId:'ra'}],slots,'south')
  assert.deepEqual([result.totalPrograms,result.completed,result.pending,result.count,result.total],[6,3,3,1,40])
  assert.equal(scoreSummary(rows,events,[],slots,'north').completed,4)
  assert.equal(scoreSummary([{...reg,status:'pending'}],events,[]).totalPrograms,0)
  assert.equal(scoreSummary(regs,events,[{...score,registrationId:'ra',totalScore:0}]).total,0)
})

test('a registration uses its assigned gateway and cannot borrow another gateway’s completed slot',()=>{
  const event={...ev,resultsPublished:false,status:'ongoing'}
  const slots=[{eventId:'a',gateway:'south',status:'completed'},
    {eventId:'a',gateway:'north',status:'ongoing'},{eventId:'a',gateway:'north',status:'completed'}]
  const summary=scoreSummary([{...reg,gateway:'north'}],[event],[],slots,'south')
  assert.deepEqual([summary.pending,summary.completed,summary.count,summary.average],[1,0,0,null])
})

test('every festival PNG has a WebP display copy alongside the original download',()=>{
  const assets=new URL('../public/festival/assets/',import.meta.url)
  const names=readdirSync(assets).filter(name=>name.endsWith('.png'))
  assert.ok(names.length)
  for(const name of names){
    const webp=readFileSync(new URL(name.replace(/\.png$/,'.webp'),assets))
    assert.equal(webp.toString('ascii',8,12),'WEBP',name)
  }
})
