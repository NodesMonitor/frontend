import { useId, useState, type PointerEvent } from 'react'
import { bucketAt, paths, type Series, type Timeline } from './series'

type Props = {
  timeline: Timeline
  lines: Series[]
  names: Record<string, string>
  format: (metric: string, value: number) => string
}

const colors = ['var(--accent)', 'var(--aqua)', 'var(--third-line)']

function step(seconds: number) {
  if (seconds >= 86400) return '1 сут'
  if (seconds >= 3600) return seconds / 3600 + ' ч'
  return seconds / 60 + ' мин'
}

export function TimelinePlot({ timeline, lines, names, format }: Props) {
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
