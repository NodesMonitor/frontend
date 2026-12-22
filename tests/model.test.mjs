import test from 'node:test'
import assert from 'node:assert/strict'
import { uptime, percent } from '../src/model.ts'

test('отсутствие данных отличается от нуля', () => {
  assert.equal(percent(0), '0 %')
  assert.equal(percent(), 'Нет данных')
  assert.equal(uptime(), 'Нет данных')
  assert.equal(uptime(0), '0 с')
})
test('длительность больше суток', () => {
  assert.equal(uptime(90599), '1 д 1 ч 9 мин')
})
