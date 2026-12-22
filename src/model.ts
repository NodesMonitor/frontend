export type User = { login: string; project: string }
export type NodeInfo = {
  id: string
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
