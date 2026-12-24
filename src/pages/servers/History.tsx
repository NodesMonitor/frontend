import { useId, useState, type PointerEvent } from 'react'
import { ChartSpline } from 'lucide-react'
import { bytes } from '../../shared/format'
import { periods } from '../../entities/fleet/model'
import { bucketAt, paths, type Series, type Timeline } from '../../shared/charts/series'
import { useSeries } from '../../shared/hooks/useSeries'

const ranges = {
  ...periods,
  '7d': '7 дней',
  '30d': '30 дней',
  '90d': '90 дней',
  '365d': '365 дней',
}
const charts = {
  cpu: { label: 'CPU', group: 'memory', lines: ['cpu'] },
  ram: { label: 'RAM', group: 'memory', lines: ['ram'] },
  swap: { label: 'SWAP', group: 'memory', lines: ['swap'] },
  load: { label: 'Нагрузка', group: 'load', lines: ['load1', 'load5', 'load15'] },
  network: { label: 'Сеть', group: 'network', lines: ['rx', 'tx'] },
  disk: { label: 'Диски', group: 'disk', lines: ['disk'] },
  io: { label: 'Ввод-вывод', group: 'io', lines: ['read', 'write'] },
  agent: { label: 'Агент', group: 'agent', lines: ['agent_cpu'] },
}
const agentCharts = {
  cpu: { label: 'CPU от одного ядра', lines: ['agent_cpu'] },
  rss: { label: 'Память RSS', lines: ['agent_rss'] },
  traffic: { label: 'Трафик контейнера', lines: ['agent_rx', 'agent_tx'] },
  buffer: { label: 'Буфер на диске', lines: ['buffer_bytes'] },
  backlog: { label: 'Пакеты в очереди', lines: ['buffer_samples'] },
}
const names: Record<string, string> = {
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
type Chart = keyof typeof charts
type Range = keyof typeof ranges
const colors = ['var(--accent)', 'var(--aqua)', 'var(--third-line)']

function format(metric: string, n: number) {
  if (metric.startsWith('load')) return n.toLocaleString('ru', { maximumFractionDigits: 2 })
  if (metric === 'agent_rss' || metric === 'buffer_bytes') return bytes(n)
  if (metric === 'buffer_samples') return n.toLocaleString('ru', { maximumFractionDigits: 2 })
  if (['cpu', 'ram', 'swap', 'disk', 'agent_cpu'].includes(metric))
    return n.toLocaleString('ru', { maximumFractionDigits: metric === 'agent_cpu' ? 4 : 2 }) + ' %'
  return bytes(n) + '/с'
}

function step(seconds: number) {
  if (seconds >= 86400) return '1 сут'
  if (seconds >= 3600) return seconds / 3600 + ' ч'
  return seconds / 60 + ' мин'
}

function Plot({ timeline, lines }: { timeline: Timeline; lines: Series[] }) {
  const gradient = useId()
  const [index, focus] = useState<number>()
  const last = timeline.slots - 1
  let latest = last
  while (latest > 0 && !lines.some((line) => line.points[latest])) latest--
  const cursor = index ?? latest
  const unit = lines[0].metric
  const formatValue = (n: number) => format(unit, n)
  const peak = Math.max(...lines.flatMap((line) => line.points.map((p) => p?.avg ?? 0)))
  const ceiling = peak === 0 ? 1 : peak * 1.1
  const stamp = (i: number) =>
    new Date(Date.parse(timeline.start) + timeline.step_seconds * i * 1000)
  const label = (i: number) =>
    timeline.step_seconds >= 1800
      ? stamp(i).toLocaleDateString('ru', {
          day: 'numeric',
          month: 'short',
          year: timeline.step_seconds === 86400 ? 'numeric' : undefined,
        })
      : stamp(i).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
  const time = stamp(cursor).toLocaleString('ru', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const x = (cursor * 100) / last
  function pointAt(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    focus(bucketAt((e.clientX - rect.left) / rect.width, timeline.slots))
  }
  return (
    <>
      <div className="plot-legend">
        {lines.map((line, i) => {
          const p = line.points[cursor]
          return (
            <div key={line.metric}>
              <i style={{ background: colors[i] }} />
              {names[line.metric]} <b>{p ? formatValue(p.avg) : '—'}</b>
            </div>
          )
        })}
      </div>
      <div className="plot-frame">
        <div className="plot-scale">
          {[ceiling, ceiling / 2, 0].map((n) => (
            <span key={n}>{formatValue(n)}</span>
          ))}
        </div>
        <div
          className="plot-area"
          tabIndex={0}
          role="slider"
          aria-label="Интервал графика"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={cursor}
          aria-valuetext={
            time +
            ' ' +
            lines
              .map(
                (l) =>
                  names[l.metric] +
                  ' ' +
                  (l.points[cursor] ? formatValue(l.points[cursor]!.avg) : 'Нет данных'),
              )
              .join(', ')
          }
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              focus(undefined)
              return
            }
            const next: Record<string, number> = {
              ArrowLeft: cursor - 1,
              ArrowRight: cursor + 1,
              Home: 0,
              End: last,
            }
            if (Object.hasOwn(next, e.key)) {
              e.preventDefault()
              focus(Math.max(0, Math.min(last, next[e.key])))
            }
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(':focus-visible')) focus(latest)
          }}
          onBlur={() => focus(undefined)}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') focus(undefined)
          }}
          onPointerMove={pointAt}
          onPointerDown={pointAt}
        >
          <svg viewBox="0 0 480 150" preserveAspectRatio="none" aria-hidden="true">
            {[0, 37.5, 75, 112.5, 150].map((y) => (
              <path
                key={y}
                d={'M0 ' + y + 'h480'}
                stroke="var(--line)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            ))}
            {lines.map((line, i) => {
              const p = line.points[cursor]
              return (
                <g key={line.metric} color={colors[i]}>
                  <defs>
                    <linearGradient id={gradient + i} x1="0" x2="0" y1="0" y2="1">
                      <stop stopColor="currentColor" stopOpacity=".22" />
                      <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
                    </linearGradient>
                  </defs>
                  {paths(
                    line.points.map((p) => p?.avg ?? null),
                    ceiling,
                    480,
                    150,
                  ).map(({ d, first, last }) => (
                    <g key={first}>
                      <path
                        d={d + ' L' + last.x + ',150 L' + first + ',150 Z'}
                        fill={'url(#' + gradient + i + ')'}
                      />
                      <path
                        d={d}
                        stroke="currentColor"
                        fill="none"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle cx={last.x} cy={last.y} r="3" fill="currentColor" />
                    </g>
                  ))}
                  {index != null && p && (
                    <circle
                      cx={x * 4.8}
                      cy={150 - (150 * p.avg) / ceiling}
                      r="5"
                      fill="currentColor"
                      stroke="var(--paper)"
                      strokeWidth="2"
                    />
                  )}
                </g>
              )
            })}
          </svg>
          {index != null && <div className="plot-cursor" style={{ left: x + '%' }} />}
          <div className="axis">
            <span>{label(0)}</span>
            <span>{label(Math.floor(last / 2))}</span>
            <span>{label(last)}</span>
          </div>
        </div>
        {index != null && (
          <div role="tooltip" className={'plot-tip ' + (x > 52 ? 'left' : 'right')}>
            <b>{time}</b>
            {lines.map((l) => {
              const p = l.points[cursor]
              return (
                <div key={l.metric}>
                  {names[l.metric]} · {p ? formatValue(p.avg) : 'Нет данных'}
                  {p && (
                    <small>
                      Мин. {formatValue(p.min)} · Макс. {formatValue(p.max)} · Замеров {p.count}
                    </small>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div className="plot-footer">
        Среднее за {step(timeline.step_seconds)}
        <span>
          {latest === last
            ? 'Текущий интервал неполный'
            : 'Последний интервал с данными · ' +
              stamp(latest).toLocaleString('ru', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
        </span>
      </div>
    </>
  )
}

export function History({ id, received }: { id: string; received: string | null }) {
  const [range, setRange] = useState<Range>(() => {
    const value = localStorage.getItem('historyPeriod')
    return value && Object.hasOwn(ranges, value) ? (value as Range) : '1h'
  })
  const [chart, setChart] = useState<Chart>('cpu')
  const [agent, setAgent] = useState<keyof typeof agentCharts>('cpu')
  const [resource, choose] = useState('')
  const group = charts[chart].group
  const { data, failed, retry } = useSeries<Timeline>(
    '/metrics/' + encodeURIComponent(id) + '/history?period=' + range + '&group=' + group,
    received,
  )
  const options = [...new Set(data?.series.map((s) => s.resource) ?? [])]
  const selected = options.includes(resource) ? resource : options[0]
  const metrics = chart === 'agent' ? agentCharts[agent].lines : charts[chart].lines
  const lines = metrics
    .map((metric) => data?.series.find((s) => s.metric === metric && s.resource === selected))
    .filter((v): v is Series => !!v)
  return (
    <section className="history" aria-label="История показателей">
      <div className="history-heading">
        <h3>
          <ChartSpline />
          История
        </h3>
        <select
          aria-label="Период истории"
          value={range}
          onChange={(e) => {
            setRange(e.target.value as Range)
            localStorage.setItem('historyPeriod', e.target.value)
          }}
        >
          {Object.entries(ranges).map(([v, label]) => (
            <option value={v} key={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="history-tabs" role="group" aria-label="Показатель">
        {Object.entries(charts).map(([k, c]) => (
          <button
            key={k}
            aria-pressed={chart === k}
            onClick={() => {
              setChart(k as Chart)
              choose('')
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      {chart === 'agent' && (
        <select
          aria-label="Показатель агента"
          value={agent}
          onChange={(e) => setAgent(e.target.value as keyof typeof agentCharts)}
        >
          {Object.entries(agentCharts).map(([k, c]) => (
            <option key={k} value={k}>
              {c.label}
            </option>
          ))}
        </select>
      )}
      {selected && (
        <select aria-label="Ресурс" value={selected} onChange={(e) => choose(e.target.value)}>
          {options.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      )}
      {failed ? (
        <p role="alert">
          Не удалось загрузить историю. <button onClick={retry}>Повторить</button>
        </p>
      ) : !data ? (
        <p className="plot-empty" role="status">
          Загружаем историю…
        </p>
      ) : !lines.length ? (
        <p className="plot-empty">Нет измерений за период</p>
      ) : (
        <Plot key={[chart, range, selected, agent].join('/')} timeline={data} lines={lines} />
      )}
      {data?.truncated && <small>Показаны 64 ресурса с самыми свежими замерами.</small>}
    </section>
  )
}
