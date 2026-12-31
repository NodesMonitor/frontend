import { type ReactNode, type FormEvent, useState } from 'react'
import { api } from '../../shared/api/client'
import { Backups } from './Backups'
import { periods, type Period, type Sort } from '../../entities/fleet/model'

type Props = {
  project: string
  setProject: (name: string) => void
  sort: Sort
  setSort: (sort: Sort) => void
  compact: boolean
  collapse: (value: boolean) => void
  period: Period
  setPeriod: (period: Period) => void
  theme: ReactNode
}

export function Settings({
  project, setProject, sort, setSort, compact, collapse, period, setPeriod, theme,
}: Props) {
  const [name, setName] = useState(project)
  const [busy, setBusy] = useState(false)
  const [message, report] = useState('')
  const [error, fail] = useState('')
  async function save(e: FormEvent) {
    e.preventDefault()
    report('')
    fail('')
    setBusy(true)
    try {
      const result = await api<{ project: string }>('/api/project', { name })
      setProject(result.project)
      setName(result.project)
      report('Название проекта сохранено')
    } catch (e) {
      fail((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="account-grid">
      <section className="surface preferences">
        <h2>Проект</h2>
        <form onSubmit={save}>
          <label>Название проекта
            <input maxLength={64} required value={name} onChange={(e) => {
              setName(e.target.value)
              report('')
            }} />
          </label>
          <small>Это название увидят все участники проекта.</small>
          <button className="primary" disabled={busy || !name.trim() || name.trim() === project}>Сохранить</button>
          {message && <p role="status">{message}</p>}
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
    <Backups />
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
      <div>
        При открытии панели
        <select aria-label="Стартовая страница" defaultValue={localStorage.getItem('landing') || 'overview'}
          onChange={e => localStorage.setItem('landing', e.target.value)}>
          <option value="overview">Обзор</option>
          <option value="servers">Серверы</option>
          <option value="incidents">Инциденты</option>
          <option value="availability">Доступность</option>
          <option value="agents">Агенты</option>
        </select>
      </div>
      <div>
        Порядок серверов
        <select aria-label="Порядок серверов" value={sort} onChange={e => setSort(e.target.value as Sort)}>
          <option value="recent">Сначала новые</option>
          <option value="name">По названию</option>
          <option value="status">Сначала проблемы</option>
          <option value="cpu">По загрузке CPU</option>
          <option value="ram">По памяти RAM</option>
        </select>
      </div>
      <small>Настройки интерфейса сохраняются в этом браузере. Стартовая страница применяется при входе без прямой ссылки.</small>
    </section>
    </div>
  )
}
