import { useState, type FormEvent } from 'react'
import { api } from '../../shared/api/client'
import { metrics, type Metric, type Rule } from './model'

export function RuleCard({ source, initial }: { source: Metric; initial: Rule }) {
  const [title, Icon] = metrics[source]
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const [saved, mark] = useState(false)
  const [enabled, toggle] = useState(initial.enabled)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    working(true)
    fail('')
    mark(false)
    try {
      await api('/api/rules/' + source, {
        enabled,
        threshold: Number(form.get('threshold')),
        hold_minutes: Number(form.get('minutes')),
      })
      mark(true)
    } catch (err) {
      fail((err as Error).message)
    } finally {
      working(false)
    }
  }
  return (
    <form
      className="surface rule-card"
      aria-label={title}
      onSubmit={save}
      onChange={() => mark(false)}
    >
      <div className="heading">
        <h3 className="card-title">
          <span className="glyph">
            <Icon />
          </span>
          {title}
        </h3>
        <label className="toggle">
          <input
            disabled={busy}
            type="checkbox"
            role="switch"
            aria-label={'Включить ' + title}
            checked={enabled}
            onChange={(e) => toggle(e.target.checked)}
          />
          {enabled ? 'Вкл.' : 'Выкл.'}
        </label>
      </div>
      <div className="threshold-fields">
        <label>
          Выше, %
          <input
            disabled={busy}
            type="number"
            min={1}
            max={99}
            name="threshold"
            required
            defaultValue={initial.threshold}
          />
        </label>
        <label>
          Длительность, мин
          <input
            disabled={busy}
            type="number"
            min={0}
            max={1440}
            required
            name="minutes"
            defaultValue={initial.hold_minutes}
          />
        </label>
      </div>
      <div className="rule-action">
        <button className="secondary" disabled={busy}>
          {busy ? 'Сохраняем…' : 'Сохранить'}
        </button>
        {saved && <small role="status">Сохранено</small>}
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
