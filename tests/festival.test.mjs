import test from 'node:test'
import assert from 'node:assert/strict'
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
