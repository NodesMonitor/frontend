export function bytes(value?: number) {
  if (value == null) return 'Нет данных'
  const units = ['Б', 'КиБ', 'МиБ', 'ГиБ', 'ТиБ', 'ПиБ', 'ЭиБ']
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return value.toLocaleString('ru', { maximumFractionDigits: 2 }) + ' ' + units[unit]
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

export function incidentDuration(seconds: number | null) {
  if (seconds == null) return '—'
  const whole = Math.round(seconds)
  const remainder = whole % 60
  return uptime(whole) + (whole >= 60 && whole < 3600 && remainder ? ' ' + remainder + ' с' : '')
}

export function percent(n?: number) {
  return n == null ? 'Нет данных' : n.toLocaleString('ru', { maximumFractionDigits: 1 }) + ' %'
}
