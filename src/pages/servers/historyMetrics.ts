import { bytes } from '../../shared/format'
import { periods } from '../../entities/fleet/model'

export const ranges = {
  ...periods,
  '7d': '7 дней',
  '30d': '30 дней',
  '90d': '90 дней',
  '365d': '365 дней',
}
export const charts = {
  cpu: { label: 'CPU', group: 'memory', lines: ['cpu'] },
  ram: { label: 'RAM', group: 'memory', lines: ['ram'] },
  swap: { label: 'SWAP', group: 'memory', lines: ['swap'] },
  load: { label: 'Нагрузка', group: 'load', lines: ['load1', 'load5', 'load15'] },
  network: { label: 'Сеть', group: 'network', lines: ['rx', 'tx'] },
  disk: { label: 'Диски', group: 'disk', lines: ['disk'] },
  io: { label: 'Ввод-вывод', group: 'io', lines: ['read', 'write'] },
  agent: { label: 'Агент', group: 'agent', lines: ['agent_cpu'] },
}
export const agentCharts = {
  cpu: { label: 'CPU от одного ядра', lines: ['agent_cpu'] },
  rss: { label: 'Память RSS', lines: ['agent_rss'] },
  traffic: { label: 'Трафик контейнера', lines: ['agent_rx', 'agent_tx'] },
  buffer: { label: 'Буфер на диске', lines: ['buffer_bytes'] },
  backlog: { label: 'Пакеты в очереди', lines: ['buffer_samples'] },
}
export const names: Record<string, string> = {
  cpu: 'Загрузка CPU',
  ram: 'Занято RAM',
  swap: 'Занято SWAP',
  load1: '1 мин',
  load5: '5 мин',
  load15: '15 мин',
  rx: 'Приём',
  tx: 'Передача',
  disk: 'Занято места',
  read: 'Чтение',
  write: 'Запись',
  agent_cpu: 'CPU',
  agent_rss: 'RSS',
  agent_rx: 'Приём',
  agent_tx: 'Передача',
  buffer_bytes: 'Занято в буфере',
  buffer_samples: 'Пакетов в очереди',
}
export type Chart = keyof typeof charts
export type Range = keyof typeof ranges

export function format(metric: string, n: number) {
  if (metric.startsWith('load')) return n.toLocaleString('ru', { maximumFractionDigits: 2 })
  if (metric === 'agent_rss' || metric === 'buffer_bytes') return bytes(n)
  if (metric === 'buffer_samples') return n.toLocaleString('ru', { maximumFractionDigits: 2 })
  if (['cpu', 'ram', 'swap', 'disk', 'agent_cpu'].includes(metric))
    return n.toLocaleString('ru', { maximumFractionDigits: metric === 'agent_cpu' ? 4 : 2 }) + ' %'
  return bytes(n) + '/с'
}
