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
  tcp_peer: string
  tcp_extra: string[]
  tcp_paused: boolean
  tcp_interval: number
  tcp_timeout: number
  tcp_failures: number
  enrolled_at: string | null
  token_active: boolean
}
export type Enrollment = {
  id: string
  name: string
  token: string
  token_expires: string
  endpoint: string
  command?: string
  manual_command?: string
  rotation?: boolean
  reconnect?: boolean
}
export type Counters = {
  input_bytes: number
  output_bytes: number
  input_delta_bytes?: number
  output_delta_bytes?: number
  elapsed_ms?: number
}
type Volume = {
  mount: string
  type: string
  used_bytes: number
  total_bytes: number
  available_bytes: number
}
export type Sample = {
  has_resources?: boolean
  measured_unix_ms: number
  agent_version: string
  helper_version?: string
  cpu_percent?: number
  ram_used_bytes?: number
  ram_total_bytes?: number
  uptime_seconds?: number
  swap_used_bytes?: number
  swap_total_bytes?: number
  load_average?: number[]
  system?: {
    os?: string
    kernel?: string
    architecture?: string
    logical_cpus?: number
    cpu_model?: string
  }
  interfaces?: { name: string; index: number; traffic: Counters }[]
  disks?: {
    measured_unix_ms: number
    filesystems?: Volume[]
    devices?: { name: string; io: Counters }[]
  }
  agent_usage?: {
    rss_bytes?: number
    cpu_percent?: number
    traffic?: Counters
    buffer_bytes?: number
    buffer_limit_bytes?: number
    buffer_samples?: number
    dropped_samples?: number
    buffer_writable?: boolean
  }
}

export function rate(c: Counters, direction: 'input' | 'output') {
  const delta = direction === 'input' ? c.input_delta_bytes : c.output_delta_bytes
  return c.elapsed_ms && delta != null ? (delta * 1000) / c.elapsed_ms : undefined
}

export function networkTotal(interfaces: NonNullable<Sample['interfaces']>) {
  return interfaces.reduce(
    (total, nic) => total + nic.traffic.input_bytes + nic.traffic.output_bytes,
    0,
  )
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
