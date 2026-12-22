export type User = { login: string; project: string }
export type NodeInfo = {
  id: string
  ip: string | null
  pinned: boolean
  name: string
  country: string
  provider: string
  group_name: string
  tcp_target: string
  enrolled_at: string | null
  token_active: boolean
}
export type Enrollment = { id: string; token: string; token_expires: string; endpoint: string }
export type Sample = {
  measured_unix_ms: number
  agent_version: string
  helper_version?: string
  cpu_percent?: number
  ram_used_bytes?: number
  ram_total_bytes?: number
  uptime_seconds?: number
}
export const statuses = {
  waiting: 'Ожидание подключения',
  online: 'Online',
  unstable: 'Unstable',
  offline: 'Offline',
  unknown: 'Нет наблюдений',
}
export type Snapshot = {
  status: keyof typeof statuses
  sample: Sample | null
  received_at: string | null
}
export type Group = { id: string; name: string }
export type Machine = NodeInfo & Snapshot
export type Point = { time: string; cpu: number | null; ram: number | null }
export const periods = { '1h': '1 час', '6h': '6 часов', '24h': '24 часа' }
export type Period = keyof typeof periods
export type Status = keyof typeof statuses
export type Filter = {
  group?: string
  country?: string
  status?: Status
  query?: string
  pinned?: boolean
}
export type Sort = 'recent' | 'name' | 'cpu' | 'ram' | 'status'

export function ram(s?: Sample | null) {
  return s?.ram_total_bytes && s.ram_used_bytes != null
    ? (s.ram_used_bytes / s.ram_total_bytes) * 100
    : undefined
}

export function average(nodes: Machine[], metric: 'cpu' | 'ram') {
  const values = nodes
    .filter((n) => n.status === 'online')
    .map((n) => (metric === 'cpu' ? n.sample?.cpu_percent : ram(n.sample)))
    .filter((v): v is number => v != null)
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : undefined
}

export function matches(n: NodeInfo, q: string) {
  const key = q.trim().toLowerCase()
  return n.name.toLowerCase().includes(key) || !!n.ip?.toLowerCase().includes(key)
}

export function filtered(nodes: Machine[], f: Filter, sort: Sort) {
  const result = nodes.filter(
    (n) =>
      matches(n, f.query || '') &&
      (f.group === undefined || n.group_name === f.group) &&
      (!f.country || n.country === f.country) &&
      (!f.status || n.status === f.status) &&
      (!f.pinned || n.pinned),
  )
  const weight = { offline: 0, unstable: 1, unknown: 2, waiting: 3, online: 4 }
  if (sort === 'recent') return result
  function value(n: Machine) {
    if (n.status !== 'online') return -1
    return (sort === 'cpu' ? n.sample?.cpu_percent : ram(n.sample)) ?? -1
  }
  return result.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'ru', { numeric: true })
    if (sort === 'status') return weight[a.status] - weight[b.status]
    return value(b) - value(a)
  })
}

export function uptime(seconds?: number) {
  if (seconds == null) return 'Нет данных'
  if (seconds < 60) return seconds + ' с'
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds / 3600) % 24
  return (
    (days ? days + ' д ' : '') +
    (days || hours ? hours + ' ч ' : '') +
    (Math.floor(seconds / 60) % 60) +
    ' мин'
  )
}

export function percent(n?: number) {
  return n == null ? 'Нет данных' : n.toLocaleString('ru', { maximumFractionDigits: 1 }) + ' %'
}

export async function api<T>(url: string, data?: object): Promise<T> {
  const res = await fetch(
    url,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-NM-Request': '1' },
          body: JSON.stringify(data),
        }
      : {},
  )
  if (!res.ok) {
    if (res.status === 401 && url !== '/api/login') window.dispatchEvent(new Event('expired'))
    const error = await res.json().catch(() => null)
    throw Error(
      error?.detail ||
        (res.status === 429 ? 'Слишком много попыток. Подождите минуту.' : 'Сервис недоступен'),
    )
  }
  return res.json()
}
