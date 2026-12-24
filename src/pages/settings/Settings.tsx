import type { ReactNode } from 'react'
import { periods, type Period } from '../../entities/fleet/model'

type Props = {
  compact: boolean
  collapse: (value: boolean) => void
  period: Period
  setPeriod: (period: Period) => void
  theme: ReactNode
}

export function Settings({ compact, collapse, period, setPeriod, theme }: Props) {
  return (
    <section className="surface preferences">
      <h2>Интерфейс</h2>
      <div>Светлая или тёмная тема{theme}</div>
      <div>
        Свёрнутое меню на компьютере
        <input
          aria-label="Свёрнутое меню"
          type="checkbox"
          checked={compact}
          onChange={(e) => collapse(e.target.checked)}
        />
      </div>
      <div>
        Период на обзоре
        <select
          aria-label="Период"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
        >
          {Object.entries(periods).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <small>Настройки хранятся в этом браузере.</small>
    </section>
  )
}
