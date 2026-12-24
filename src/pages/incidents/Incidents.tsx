import { useState } from 'react'
import { ArrowRight, CheckCircle2, CircleAlert, ChevronRight } from 'lucide-react'
import { useSeries } from '../../shared/hooks/useSeries'
import { incidentDuration } from '../../shared/format'

type Incident = {
  id: string
  node_id: string
  name: string
  source: 'heartbeat' | 'tcp' | 'cpu' | 'ram' | 'disk'
  reading: number | null
  threshold: number | null
  hold_minutes: number | null
  target: string
  started_at: string
  detected_at: string
  ended_at: string | null
  resolution: 'disabled' | 'recovered' | null
}

function stamp(date: string) {
  return new Date(date).toLocaleString('ru', { dateStyle: 'short', timeStyle: 'medium' })
}

function description(i: Incident) {
  if (i.source === 'heartbeat') return 'Потеря сигнала агента'
  if (i.source === 'tcp') return 'Нет ответа TCP · ' + i.target
  const label = i.source === 'disk' ? 'Диск ' + i.target : i.source.toUpperCase()
  const value = i.reading?.toLocaleString('ru', { maximumFractionDigits: 2 })
  return (
    label +
    ' · ' +
    value +
    ' % при пороге ' +
    i.threshold +
    ' %' +
    (i.hold_minutes ? ' · ' + i.hold_minutes + ' мин' : '')
  )
}

export function Incidents({
  open,
  overview = false,
}: {
  open: (id: string) => void
  overview?: boolean
}) {
  const [active, setActive] = useState(false)
  const [offset, setOffset] = useState(0)
  const size = overview ? 4 : 25
  const { data, failed, retry } = useSeries<Incident[]>(
    '/api/incidents?active=' + active + '&offset=' + offset + '&limit=' + (size + 1),
    undefined,
    10000,
  )
  return (
    <section className="surface incidents">
      <div className="section-head">
        <h2>{overview ? 'Проблемы и последние события' : 'Журнал событий'}</h2>
        {overview ? (
          <button className="link" onClick={() => (location.hash = 'incidents')}>
            Все <ArrowRight />
          </button>
        ) : (
          <div className="segmented">
            {['Все', 'Активные'].map((label, i) => (
              <button
                key={label}
                aria-pressed={active === !!i}
                onClick={() => {
                  setActive(!!i)
                  setOffset(0)
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {failed ? (
        <p role="alert">
          Журнал недоступен <button onClick={retry}>Повторить</button>
        </p>
      ) : !data ? (
        <small>Загружаем события…</small>
      ) : (
        !data.length && <p>{active ? 'Активных инцидентов нет' : 'В журнале пока нет записей'}</p>
      )}
      {data?.slice(0, size).map((incident) => {
        const { id, name, started_at, ended_at, detected_at, resolution } = incident
        const elapsed = Math.max(
          0,
          (ended_at ? Date.parse(ended_at) : Date.now()) - Date.parse(started_at),
        )
        const resolved = resolution === 'disabled' ? 'Проверка отключена' : 'Восстановлено'
        return (
          <button key={id} className="event-row" onClick={() => open(incident.node_id)}>
            <span className={'event-icon ' + (ended_at ? 'closed' : 'ongoing')}>
              {ended_at ? <CheckCircle2 /> : <CircleAlert />}
            </span>
            <span>
              <b>{name}</b>
              <small>{description(incident)}</small>
              {!overview && (
                <small>
                  Начало {stamp(started_at)} · Обнаружено {stamp(detected_at)}
                </small>
              )}
            </span>
            <span className="event-result">
              <b>
                {ended_at ? resolved : 'Активен'} · {incidentDuration(elapsed / 1000)}
              </b>
              <small>{stamp(ended_at || detected_at)}</small>
            </span>
            <ChevronRight />
          </button>
        )
      })}
      {!overview && (offset > 0 || (data && data.length > size)) && (
        <div className="event-pages">
          <button disabled={!offset} onClick={() => setOffset(offset - size)}>
            Назад
          </button>
          <small>Страница {1 + offset / size}</small>
          <button disabled={!data || data.length <= size} onClick={() => setOffset(offset + size)}>
            Далее
          </button>
        </div>
      )}
    </section>
  )
}
