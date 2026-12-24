import { type Machine, statuses } from '../fleet/model'
import { incidentDuration as duration } from '../../shared/format'
import { useSeries } from '../../shared/hooks/useSeries'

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
export type Report = {
  start: string
  end: string
  fleet: Record<Source, Stats>
  nodes: Record<string, Record<Source, Stats>>
  targets?: Record<string, Record<string, Stats>>
}
export const periods = { '24h': '24 ч', '7d': '7 дней', '30d': '30 дней', '90d': '90 дней' }
export const label = { heartbeat: 'Heartbeat', tcp: 'TCP' }
export const state = { ...statuses, disabled: 'Отключено' }
export const ratio = (v: number | null) =>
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
  endpoint,
  full = false,
}: {
  report: Report
  id: string
  source: Source
  endpoint?: string
  full?: boolean
}) {
  const s = endpoint ? report.targets?.[id]?.[endpoint] : report.nodes[id]?.[source]
  if (!s) return null
  const first = Date.parse(report.start)
  const offset = (v: string) => (100 * (Date.parse(v) - first)) / (Date.parse(report.end) - first)
  const known = s.availability != null
  return (
    <div className="source-line">
      <div className="source-heading">
        <b>{endpoint || label[source]}</b>
        <span>{state[s.status]}</span>
        <strong>{ratio(s.availability)}</strong>
      </div>
      <div
        className="uptime-track"
        role="img"
        aria-label={
          (endpoint || label[source]) +
          ' · ' +
          state[s.status] +
          ' · доступность ' +
          ratio(s.availability)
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

export function Signals({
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
  const endpoints = Object.keys(report.targets?.[node.id] ?? {}).sort()
  const note =
    !configured || node.tcp_paused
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
      {configured && (
        <small className="endpoint">
          {[node.tcp_target, ...(node.tcp_extra ?? [])].join(' · ')} · каждые{' '}
          {node.tcp_interval || 30} с
        </small>
      )}
      {node.tcp_paused && (
        <p className="warning">
          Проверка приостановлена. Проверьте публичный IP агента и разрешённые адреса.
        </p>
      )}
      {configured || current.tcp.coverage > 0 ? (
        <Timeline report={report} source="tcp" id={node.id} full={full} />
      ) : (
        <small className="endpoint">TCP-проверка не настроена</small>
      )}
      {endpoints.length > 1 && (
        <details className="tcp-history">
          <summary>По портам ({endpoints.length})</summary>
          {endpoints.map((endpoint) => (
            <Timeline
              key={endpoint}
              endpoint={endpoint}
              report={report}
              source="tcp"
              id={node.id}
              full={full}
            />
          ))}
        </details>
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
