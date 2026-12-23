import { useState } from 'react'
import { Activity, ArrowRight, RadioTower } from 'lucide-react'
import { type Machine, statuses, incidentDuration as duration } from './model'
import { useSeries } from './useSeries'
import './availability.css'

type Status = keyof typeof statuses | 'disabled'
type Stats = {
  status: Status
  availability: number | null
  coverage: number
  downtime_seconds: number
  failures: number
  last_failure: string | null
  continuous_seconds: number
  mean_recovery_seconds: number | null
  max_recovery_seconds: number | null
  intervals: { start: string; end: string; status: Status }[]
}
type Source = 'heartbeat' | 'tcp'
type Report = {
  start: string
  end: string
  fleet: Record<Source, Stats>
  nodes: Record<string, Record<Source, Stats>>
}
const periods = { '24h': '24 ч', '7d': '7 дней', '30d': '30 дней', '90d': '90 дней' }
const label = { heartbeat: 'Heartbeat', tcp: 'TCP' }
const state = { ...statuses, disabled: 'Отключено' }
const ratio = (v: number | null) =>
  v == null
    ? 'Нет данных'
    : v > 0 && v < 0.01
      ? '< 0,01 %'
      : v > 99.99 && v < 100
        ? '> 99,99 %'
        : v.toLocaleString('ru', { maximumFractionDigits: 2 }) + ' %'
const date = (v: string) =>
  new Date(v).toLocaleString('ru', { dateStyle: 'short', timeStyle: 'medium' })

function Timeline({
  report,
  id,
  source,
  full = false,
}: {
  report: Report
  id: string
  source: Source
  full?: boolean
}) {
  const s = report.nodes[id]?.[source]
  if (!s) return null
  const first = Date.parse(report.start)
  const offset = (v: string) => (100 * (Date.parse(v) - first)) / (Date.parse(report.end) - first)
  const known = s.availability != null
  return (
    <div className="source-line">
      <div className="source-heading">
        <b>{label[source]}</b>
        <span>{state[s.status]}</span>
        <strong>{ratio(s.availability)}</strong>
      </div>
      <div
        className="uptime-track"
        role="img"
        aria-label={
          label[source] + ' · ' + state[s.status] + ' · доступность ' + ratio(s.availability)
        }
      >
        {s.intervals.map((part, i) => (
          <span
            key={i}
            data-state={part.status}
            title={state[part.status] + ' · ' + date(part.start) + ' — ' + date(part.end)}
            style={{
              left: 'min(' + offset(part.start) + '%, 100% - 3px)',
              width: offset(part.end) - offset(part.start) + '%',
              background: 'var(--' + (part.status === 'disabled' ? 'unknown' : part.status) + ')',
            }}
          />
        ))}
      </div>
      {full && (
        <div className="track-bounds">
          <small>{date(report.start)}</small>
          <small>{date(report.end)}</small>
        </div>
      )}
      <small>
        Покрытие {ratio(s.coverage)}
        {known && ' · Простой ' + duration(s.downtime_seconds) + ' · Сбоев ' + s.failures}
      </small>
      {full && known && (
        <dl className="recovery">
          <div>
            <dt>Без перерыва</dt>
            <dd>
              {s.status === 'online' || s.status === 'unstable'
                ? duration(s.continuous_seconds)
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Последний сбой</dt>
            <dd>{s.last_failure ? date(s.last_failure) : '—'}</dd>
          </div>
          <div>
            <dt>В среднем до восстановления</dt>
            <dd>{duration(s.mean_recovery_seconds)}</dd>
          </div>
          <div>
            <dt>Максимум до восстановления</dt>
            <dd>{duration(s.max_recovery_seconds)}</dd>
          </div>
        </dl>
      )}
    </div>
  )
}

function Signals({
  report,
  node,
  full = false,
}: {
  report: Report
  node: Machine
  full?: boolean
}) {
  const current = report.nodes[node.id]
  if (!current) return null
  const hb = current.heartbeat.status
  const tcp = current.tcp.status
  const configured = !!node.tcp_target
  const note = !configured
    ? ''
    : tcp === 'offline' && hb === 'offline'
      ? 'Вероятная недоступность сервера. Причину нужно проверить.'
      : tcp === 'offline' && hb === 'online'
        ? 'Агент на связи, но TCP не отвечает.'
        : tcp === 'online' && hb === 'offline'
          ? 'TCP отвечает, но сигнал агента потерян.'
          : ''
  return (
    <>
      <Timeline report={report} source="heartbeat" id={node.id} full={full} />
      {configured && <small className="endpoint">{node.tcp_target}</small>}
      {configured || current.tcp.coverage > 0 ? (
        <Timeline report={report} source="tcp" id={node.id} full={full} />
      ) : (
        <small className="endpoint">TCP · цель не задана</small>
      )}
      {note && <p className="warning">{note}</p>}
    </>
  )
}

export function SignalSummary({ node }: { node: Machine }) {
  const { data, failed, retry } = useSeries<Report>(
    '/metrics/' + node.id + '/availability?period=24h',
    node.status,
    10000,
  )
  return (
    <section className="signal-summary">
      <h3>Доступность за 24 часа</h3>
      {failed ? (
        <p role="alert">
          Нет данных <button onClick={retry}>Повторить</button>
        </p>
      ) : data ? (
        <Signals report={data} node={node} />
      ) : (
        <small>Загружаем интервалы…</small>
      )}
    </section>
  )
}

export function Availability({ nodes, open }: { nodes: Machine[]; open: (id: string) => void }) {
  const [period, choose] = useState(() => {
    const saved = localStorage.getItem('availabilityPeriod') || ''
    return Object.hasOwn(periods, saved) ? saved : '24h'
  })
  const { data, failed, retry } = useSeries<Report>(
    '/metrics/availability?period=' + period,
    undefined,
    10000,
  )
  return (
    <div className="availability">
      <div className="section-head">
        <h2>По всему проекту</h2>
        <div className="segmented" aria-label="Период доступности">
          {Object.entries(periods).map(([v, text]) => (
            <button
              key={v}
              aria-pressed={period === v}
              onClick={() => {
                choose(v)
                localStorage.setItem('availabilityPeriod', v)
              }}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      {failed ? (
        <p role="alert">
          Статистика недоступна <button onClick={retry}>Повторить</button>
        </p>
      ) : !data ? (
        <p>Загружаем интервалы…</p>
      ) : (
        <>
          <div className="uptime-totals">
            {(['heartbeat', 'tcp'] as const).map((k) => {
              const s = data.fleet[k]
              return (
                <section className="surface" key={k}>
                  <div className="card-title">
                    <span className="glyph">
                      {k === 'heartbeat' ? <Activity /> : <RadioTower />}
                    </span>
                    {label[k]}
                  </div>
                  <strong>{ratio(s.availability)}</strong>
                  <small>
                    Покрытие {ratio(s.coverage)}
                    {s.availability != null && ' · Сбоев ' + s.failures}
                  </small>
                </section>
              )
            })}
          </div>
          <div className="uptime-key">
            {(['online', 'unstable', 'offline', 'unknown'] as const).map((k) => (
              <small key={k}>
                <i style={{ background: 'var(--' + k + ')' }} />
                {state[k]}
              </small>
            ))}
          </div>
          {nodes.map((node) => (
            <section className="surface" key={node.id}>
              <button className="node-jump" onClick={() => open(node.id)}>
                {node.name}
                <ArrowRight />
              </button>
              <Signals node={node} report={data} full />
            </section>
          ))}
          <small>
            Покрытие показывает, какую часть периода удалось наблюдать. Доступность рассчитана
            только за это время. Для проекта учитывается длительность наблюдений каждого сервера.
          </small>
        </>
      )}
    </div>
  )
}
