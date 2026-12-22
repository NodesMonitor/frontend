import test from 'node:test'
import assert from 'node:assert/strict'
import { uptime, percent, average, filtered } from '../src/model.ts'

test('отсутствие данных отличается от нуля', () => {
  assert.equal(percent(0), '0 %')
  assert.equal(percent(), 'Нет данных')
  assert.equal(uptime(), 'Нет данных')
  assert.equal(uptime(0), '0 с')
})
test('длительность больше суток', () => {
  assert.equal(uptime(90599), '1 д 1 ч 9 мин')
})

const nodes = [
  {
    name: 'Edge-2',
    ip: '2001:db8::1',
    group_name: '',
    country: 'DE',
    status: 'online',
    sample: { cpu_percent: 0, ram_used_bytes: 10, ram_total_bytes: 20 },
  },
  {
    name: 'Edge-10',
    group_name: 'Сеть',
    country: 'DE',
    status: 'online',
    sample: { cpu_percent: 40 },
  },
  {
    name: 'Cache',
    group_name: 'Сеть',
    country: 'FI',
    status: 'offline',
    pinned: true,
    sample: { cpu_percent: 98 },
  },
]
test('средняя нагрузка учитывает только доступные свежие измерения', () => {
  assert.equal(average(nodes, 'cpu'), 20)
  assert.equal(average(nodes, 'ram'), 50)
  assert.equal(average(nodes.slice(2), 'cpu'), undefined)
})
test('комбинированный поиск, закрепление и сортировка', () => {
  assert.deepEqual(filtered(nodes, { query: 'DB8::', group: '' }, 'name'), [nodes[0]])
  assert.deepEqual(
    filtered(nodes, { group: 'Сеть', country: 'DE', status: 'online', query: 'edge' }, 'recent'),
    [nodes[1]],
  )
  assert.deepEqual(filtered(nodes, { pinned: true }, 'status'), [nodes[2]])
  assert.deepEqual(filtered(nodes, {}, 'cpu'), [nodes[1], nodes[0], nodes[2]])
})
