import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, Cpu, Folder, MemoryStick, Server, Star } from 'lucide-react'
import { api } from '../../shared/api/client'
import {
  average,
  periods,
  ram,
  statuses,
  type Filter,
  type Group,
  type Machine,
  type Period,
  type Point,
  type Status,
} from '../../entities/fleet/model'
import { percent } from '../../shared/format'
import { Badge, Favorite } from '../../entities/fleet/indicators'

function Chart({ points, metric }: { points: Point[]; metric: 'cpu' | 'ram' }) {
  const [index, hover] = useState<number>()
  const values = points.map((p) => p[metric])
  const numbers = values.filter((v): v is number => v != null)
  if (!numbers.length) return <small className="no-chart">Нет измерений за период</small>
  const top = Math.max(1, ...numbers) * 1.12
  const minutes = (Date.parse(points[1].time) - Date.parse(points[0].time)) / 60000
  const pos = (i: number) => [(i * 300) / (points.length - 1), 77 - ((values[i] ?? 0) * 70) / top]
  const lines: number[][] = []
  values.forEach((v, i) => {
    if (v == null) return
    if (i === 0 || values[i - 1] == null) lines.push([])
    lines.at(-1)!.push(i)
  })
  const time = (i: number) =>
    new Date(points[i].time).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
  const active = index !== undefined && points[index] != null
  return (
    <div className="trend" onPointerLeave={() => hover(undefined)}>
      <svg
        preserveAspectRatio="none"
        viewBox="0 0 300 82"
        role="img"
        aria-label={'Динамика ' + metric.toUpperCase()}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          hover(Math.round(((e.clientX - rect.left) / rect.width) * (points.length - 1)))
        }}
      >
        <defs>
          <linearGradient id={metric} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".25" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
          </linearGradient>
        </defs>
        {[20, 48, 77].map((y) => (
          <path key={y} d={'M0 ' + y + 'h300'} stroke="var(--line)" strokeDasharray="3 4" />
        ))}
        {lines.map((segment) => {
          const first = segment[0],
            last = segment.at(-1)!
          const line = 'M' + segment.map((i) => pos(i).join(',')).join(' L')
          return (
            <g key={first}>
              <path
                d={line + ' L' + pos(last)[0] + ',82 L' + pos(first)[0] + ',82 Z'}
                fill={'url(#' + metric + ')'}
              />
              <path
                d={line}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={pos(last)[0]} cy={pos(last)[1]} r="2.8" fill="currentColor" />
            </g>
          )
        })}
        {active && (
          <path d={'M' + pos(index)[0] + ' 0v82'} stroke="currentColor" strokeDasharray="4 3" />
        )}
      </svg>
      {active && (
        <small
          className="chart-tip"
          style={{ left: Math.max(26, Math.min(74, (index * 100) / (points.length - 1))) + '%' }}
        >
          {time(index)} · {percent(values[index] ?? undefined)}
        </small>
      )}
      <div className="axis">
        <span>{time(0)}</span>
        <span>Среднее за {minutes} мин</span>
        <span>{time(points.length - 1)}</span>
      </div>
    </div>
  )
}

type Props = {
  nodes: Machine[]
  groups: Group[]
  period: Period
  setPeriod: (period: Period) => void
  browse: (filter: Filter, id?: string) => void
  pin: (node: Machine) => void
}
export function Overview({ nodes, groups, period, setPeriod, browse, pin }: Props) {
  const [points, setPoints] = useState<Point[]>()
  const [failed, fail] = useState(false)
  const [pinned, onlyPinned] = useState(false)
  const ids = nodes.map((n) => n.id).join(',')
  useEffect(() => {
    let stopped = false
    async function load() {
      try {
        const rows = await api<Point[]>('/metrics/trend?period=' + period)
        if (!stopped) {
          setPoints(rows)
          fail(false)
        }
      } catch {
        if (!stopped) fail(true)
      }
    }
    setPoints(undefined)
    fail(false)
    load()
    const timer = setInterval(load, 30000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [period, ids])
  const counts = (Object.keys(statuses) as Status[]).map((status) => ({
    status,
    n: nodes.filter((node) => node.status === status).length,
  }))
  let angle = 0
  const gradient = counts
    .map(({ status, n }) => {
      const from = angle
      angle += (360 * n) / nodes.length
      return 'var(--' + status + ') ' + from + 'deg ' + angle + 'deg'
    })
    .join(',')
  const favorites = nodes.filter((n) => n.pinned)
  const visible = pinned ? favorites : [...favorites, ...nodes.filter((n) => !n.pinned)]
  const categories = [
    ...groups.map((g) => g.name),
    ...(nodes.some((n) => !n.group_name) ? [''] : []),
  ]
  return (
    <>
      <div className="section-head">
        <h2>Состояние парка</h2>
        <div className="segmented">
          {Object.entries(periods).map(([v, label]) => (
            <button key={v} aria-pressed={period === v} onClick={() => setPeriod(v as Period)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overview">
        <section className="surface summary">
          <div className="card-title">
            <span className="glyph">
              <Server />
            </span>
            Серверы
          </div>
          <div className="distribution">
            <button
              className="donut"
              aria-label="Все серверы"
              onClick={() => browse({})}
              style={{ background: 'conic-gradient(' + gradient + ')' }}
            >
              <span>
                <b>{nodes.length}</b>
                <small>Всего</small>
              </span>
            </button>
            <div className="legend">
              {counts.map(({ status, n }) => (
                <button key={status} onClick={() => browse({ status })}>
                  <i style={{ background: 'var(--' + status + ')' }} />
                  {status === 'waiting'
                    ? 'Ожидание'
                    : status === 'unknown'
                      ? 'Unknown'
                      : statuses[status]}
                  <b>{n}</b>
                </button>
              ))}
            </div>
          </div>
        </section>
        {(['cpu', 'ram'] as const).map((metric) => (
          <section className={'surface load ' + metric} key={metric}>
            <div className="card-title">
              <span className="glyph">{metric === 'cpu' ? <Cpu /> : <MemoryStick />}</span>
              {metric === 'cpu' ? 'Загрузка CPU' : 'Память RAM'}
            </div>
            <strong>{percent(average(nodes, metric))}</strong>
            <small>В среднем · Online</small>
            {failed ? (
              <small className="no-chart">История недоступна</small>
            ) : points ? (
              <Chart metric={metric} points={points} />
            ) : (
              <small className="no-chart">Загружаем историю…</small>
            )}
          </section>
        ))}
      </div>
      <div className="overview-bottom">
        <section className="surface list-card">
          <div className="heading">
            <h2>{pinned ? 'Закреплённые' : 'Серверы'}</h2>
            <div className="tools">
              <button
                className={'icon star ' + (pinned ? 'pinned' : '')}
                aria-pressed={pinned}
                title="Только закреплённые"
                aria-label="Только закреплённые"
                onClick={() => onlyPinned(!pinned)}
              >
                <Star fill={pinned ? 'currentColor' : 'none'} />
              </button>
              <button className="link" onClick={() => browse({ pinned })}>
                Все <ArrowRight />
              </button>
            </div>
          </div>
          {visible.length ? (
            <>
              <div className="table-line labels">
                <span>Название</span>
                <span>Статус</span>
                <span>CPU</span>
                <span>RAM</span>
              </div>
              {visible.slice(0, 6).map((n) => (
                <div className="table-wrap" key={n.id}>
                  <button className="table-line" onClick={() => browse({}, n.id)}>
                    <span className="identity">
                      <Server />
                      <span>
                        {n.name}
                        <small>{n.ip || n.group_name || n.provider}</small>
                      </span>
                    </span>
                    <Badge status={n.status} />
                    <span>{n.status === 'online' ? percent(n.sample?.cpu_percent) : '—'}</span>
                    <span>{n.status === 'online' ? percent(ram(n.sample)) : '—'}</span>
                  </button>
                  <Favorite node={n} toggle={() => pin(n)} />
                </div>
              ))}
            </>
          ) : (
            <p className="no-fav">Нажмите звезду рядом с сервером, чтобы закрепить его здесь.</p>
          )}
        </section>
        <section className="surface list-card">
          <div className="heading">
            <h2>Группы</h2>
            <span className="caption">Online / всего</span>
          </div>
          {categories.map((group) => {
            const list = nodes.filter((n) => n.group_name === group)
            return (
              <button key={group} className="group-row" onClick={() => browse({ group })}>
                <span className="glyph">
                  <Folder />
                </span>
                <b>{group || 'Без группы'}</b>
                <small>
                  {list.filter((n) => n.status === 'online').length} / {list.length}
                </small>
                <ChevronRight />
              </button>
            )
          })}
        </section>
      </div>
    </>
  )
}
