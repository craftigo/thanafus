import test from 'node:test'
import assert from 'node:assert/strict'
import { gatewayOpening, gatewayCountdown } from '../src/festival/gatewayCountdown.js'

const opening = gatewayOpening('2027-01-10', 9 * 60)
const at = time => gatewayCountdown(time, opening)

test('Gateway 2 opens on Sunday morning IST and counts across the new year', () => {
  assert.equal(opening, Date.parse('2027-01-10T03:30:00Z'))
  assert.equal(new Date(opening).getUTCDay(), 0)
  assert.deepEqual(at(Date.parse('2026-12-30T18:29:59Z')).parts, [10, 9, 0, 1])
})

test('delayed ticks resync to the next second and never show zero early', () => {
  assert.deepEqual(at(opening - 3600001), {
    phase: 'countdown', parts: [0, 1, 0, 1], delay: 1,
  })
  assert.deepEqual(at(opening - 3599000).parts, [0, 0, 59, 59])
  assert.deepEqual(at(opening - 186), {
    phase: 'countdown', parts: [0, 0, 0, 1], delay: 186,
  })
})

test('the radio expires at the scheduled instant and stays hidden afterward', () => {
  assert.deepEqual(at(opening - 1), { phase: 'countdown', parts: [0, 0, 0, 1], delay: 1 })
  assert.deepEqual(at(opening), { phase: 'finished' })
  assert.deepEqual(at(opening + 1), { phase: 'finished' })
  assert.deepEqual(at(opening + 86400000), { phase: 'finished' })
})

test('the countdown follows timetable changes and hides when no date is set', () => {
  assert.deepEqual(gatewayCountdown(opening, gatewayOpening('2027-01-10', 570)).parts, [0, 0, 30, 0])
  assert.equal(gatewayCountdown(opening, gatewayOpening('', 570)).phase, 'finished')
})
