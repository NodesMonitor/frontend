import test from 'node:test'
import assert from 'node:assert/strict'
import { uptime, incidentDuration, percent, bytes } from '../src/shared/format.ts'
import { average, filtered, rate, networkTotal } from '../src/entities/fleet/model.ts'

test('короткий простой показывается с секундами', () => {
  assert.equal(incidentDuration(82.85), '1 мин 23 с')
  assert.equal(incidentDuration(0), '0 с')
  assert.equal(incidentDuration(null), '—')
})

test('скорость учитывает фактический интервал, первый замер и отсутствие трафика', () => {
  const counters = { input_bytes: 4096, output_bytes: 0 }
  assert.equal(rate(counters, 'input'), undefined)
  const next = { ...counters, elapsed_ms: 2500, input_delta_bytes: 2560, output_delta_bytes: 0 }
  assert.equal(rate(next, 'input'), 1024)
  assert.equal(rate(next, 'output'), 0)
  assert.equal(rate({ ...next, elapsed_ms: 0 }, 'input'), undefined)
  assert.equal(
    networkTotal([{ traffic: counters }, { traffic: { input_bytes: 0, output_bytes: 1 } }]),
    4097,
  )
  assert.equal(bytes(1024), '1 КиБ')
  assert.equal(bytes(0), '0 Б')
  assert.equal(bytes(), 'Нет данных')
})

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
