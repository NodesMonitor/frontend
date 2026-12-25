import { paths } from '../../shared/charts/series'
import { useSeries } from '../../shared/hooks/useSeries'
import { percent } from '../../shared/format'
import { ram, type Machine } from '../../entities/fleet/model'

type Values = (number | null)[]
type Spark = { cpu: Values; ram: Values }

export function useSparks(enabled: boolean) {
  return useSeries<Record<string, Spark>>(enabled ? '/metrics/sparks' : '')
}

function Mini({ name, values, current }: { name: string; values: Values; current?: number }) {
  const peak = Math.max(1, ...values.map((v) => v ?? 0)) * 1.12
  const lines = paths(values, peak, 90, 22)
  return (
    <span>
      <small>
        {name} <b>{current == null ? '—' : percent(current)}</b>
      </small>
      {lines.length ? (
        <svg
          viewBox="-2 -2 94 26"
          preserveAspectRatio="none"
          role="img"
          aria-label={name + ' за час'}
        >
          {lines.map(({ d, first, last }) => (
            <g key={first}>
              <path
                d={d + ' L' + last.x + ',22 L' + first + ',22 Z'}
                fill="currentColor"
                opacity=".12"
              />
              <path
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={last.x} cy={last.y} r="1.9" fill="currentColor" />
            </g>
          ))}
        </svg>
      ) : (
        <small>Нет данных</small>
      )}
    </span>
  )
}

export function Sparks({
  node,
  series,
  failed,
}: {
  node: Machine
  series?: Spark
  failed?: boolean
}) {
  if (failed) return <small>История недоступна</small>
  if (!series) return null
  const s = node.status === 'online' ? node.sample : null
  const memory = ram(s)
  if (
    s?.cpu_percent == null &&
    memory == null &&
    !series.cpu.some((v) => v != null) &&
    !series.ram.some((v) => v != null)
  ) {
    return <small>За последний час нет данных</small>
  }
  return (
    <span className="sparks" title="Последний час · шаг 2 минуты">
      <Mini name="CPU" current={s?.cpu_percent} values={series.cpu} />
      <Mini name="RAM" current={memory} values={series.ram} />
    </span>
  )
}
