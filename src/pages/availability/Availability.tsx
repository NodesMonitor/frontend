import { useState } from 'react'
import { Activity, ArrowRight, RadioTower } from 'lucide-react'
import { type Machine } from '../../entities/fleet/model'
import { useSeries } from '../../shared/hooks/useSeries'
import {
  Signals,
  type Report,
  periods,
  label,
  state,
  ratio,
} from '../../entities/availability/Signals'

export function Availability({
  nodes,
  open,
  configure,
}: {
  nodes: Machine[]
  open: (id: string) => void
  configure: (node?: Machine) => void
}) {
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
              const empty = k === 'tcp' && !nodes.some((n) => n.tcp_target)
              return (
                <section className="surface" key={k}>
                  <div className="card-title">
                    <span className="glyph">
                      {k === 'heartbeat' ? <Activity /> : <RadioTower />}
                    </span>
                    {label[k]}
                  </div>
                  {empty && (
                    <>
                      <strong className="tcp-empty">TCP-проверка не настроена</strong>
                      <button className="secondary" onClick={() => configure()}>
                        Настроить
                      </button>
                    </>
                  )}
                  {(!empty || s.availability != null) && (
                    <>
                      <strong>{ratio(s.availability)}</strong>
                      <small>
                        Покрытие {ratio(s.coverage)}
                        {s.availability != null && ' · Сбоев ' + s.failures}
                      </small>
                    </>
                  )}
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
              <div className="tcp-action-row">
                <button className="node-jump" onClick={() => open(node.id)}>
                  {node.name}
                  <ArrowRight />
                </button>
                <button className="secondary" onClick={() => configure(node)}>
                  Настроить TCP
                </button>
              </div>
              <Signals node={node} report={data} full />
            </section>
          ))}
          <small>
            Покрытие показывает, какую часть периода удалось наблюдать. Доступность рассчитана
            только за это время. Для проекта учитывается длительность наблюдений каждого сервера.
            Если недоступен хотя бы один порт, сервер считается недоступным по TCP.
          </small>
        </>
      )}
    </div>
  )
}
