import { useState } from 'react'
import { ChartSpline } from 'lucide-react'
import type { Series, Timeline } from '../../shared/charts/series'
import { TimelinePlot } from '../../shared/charts/TimelinePlot'
import { useSeries } from '../../shared/hooks/useSeries'
import { agentCharts, charts, ranges, names, format, type Chart, type Range } from './historyMetrics'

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
        <TimelinePlot
          key={[chart, range, selected, agent].join('/')}
          timeline={data}
          lines={lines}
          names={names}
          format={format}
        />
      )}
      {data?.truncated && <small>Показаны 64 ресурса с самыми свежими замерами.</small>}
    </section>
  )
}
