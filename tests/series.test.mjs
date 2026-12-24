import test from 'node:test'
import assert from 'node:assert/strict'
import { paths, bucketAt } from '../src/shared/charts/series.ts'

test('пропуск разрывает график, нулевой и одиночный замеры остаются', () => {
  const lines = paths([null, 0, 10, null, 5], 10, 100, 30)
  assert.equal(lines.length, 2)
  assert.equal(lines[0].d, 'M25.00,30.00 L50.00,0.00')
  assert.deepEqual(lines[1].last, { x: 100, y: 15 })
  assert.deepEqual(paths([null, null], 1, 100, 30), [])
})
test('выбор точки на краях графика', () => {
  assert.equal(bucketAt(-0.2, 60), 0)
  assert.equal(bucketAt(0.5, 365), 182)
  assert.equal(bucketAt(1.1, 365), 364)
})
