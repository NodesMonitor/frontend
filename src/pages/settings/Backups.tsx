import { useEffect, useState } from 'react'
import { Archive, HardDrive, RefreshCw, ShieldCheck } from 'lucide-react'
import { api } from '../../shared/api/client'
import './backups.css'

type Action = 'verify' | 'cleanup' | 'create'
type Copy = {
  id: string
  created: number
  bytes: number
  previous: number
  compressed?: boolean
  invalid?: boolean
}
type Inventory = {
  enabled: boolean
  keep: number
  free: number
  total: number
  copies: Copy[]
  job?: { running: boolean; action: Action; id?: string; ok?: boolean; error?: string }
}

const endpoint = '/api/backups'
const format = (bytes: number) => {
  const scale = bytes >= 2 ** 30 ? 30 : bytes < 2 ** 20 && bytes > 0 ? 10 : 20
  return (bytes / 2 ** scale).toLocaleString('ru', { maximumFractionDigits: 2 }) +
    (scale === 30 ? ' ГиБ' : scale === 20 ? ' МиБ' : ' КиБ')
}
const labels = {
  create: ['Создаём копию. Панель временно отключится.', 'Копия создана'],
  cleanup: ['Проверяем копии и удаляем старые версии…', 'Очистка завершена'],
  verify: ['Проверяем контрольные суммы…', 'Контрольные суммы совпадают'],
}

export function Backups() {
  const [data, setData] = useState<Inventory>()
  const [error, fail] = useState('')
  const [pending, confirm] = useState<'create' | 'cleanup'>()
  const [waiting, wait] = useState<Action>()
  const [posting, post] = useState(false)
  const [revision, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let timer: number
    async function read() {
      try {
        const next = await api<Inventory>(endpoint, undefined, controller.signal)
        if (controller.signal.aborted) return
        setData(next)
        fail('')
        if (!next.job?.running) {
          wait(undefined)
          return
        }
      } catch (e) {
        if (controller.signal.aborted) return
        if (!waiting) {
          fail((e as Error).message)
          return
        }
        fail('Ждём восстановления связи с панелью…')
      }
      timer = window.setTimeout(read, 3000)
    }
    void read()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [revision, waiting])
  async function submit(action: Action, id?: string) {
    if (posting) return
    post(true)
    confirm(undefined)
    fail('')
    try {
      await api(endpoint, id ? { action, id } : { action, confirmed: true })
      wait(action)
      refresh(n => n + 1)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      post(false)
    }
  }
  if (data && !data.enabled) return null
  const job = data?.job
  const active = waiting ?? (job?.running ? job.action : undefined)
  const copies = data?.copies ?? []
  const sum = (rows: Copy[]) => rows.reduce((total, row) => total + row.bytes + row.previous, 0)
  const expired = copies.slice(data?.keep ?? 2)
  const invalid = copies.some(row => row.invalid)
  return (
    <section className="surface backups" aria-label="Резервные копии">
      <header>
        <h2>Резервные копии</h2>
        <button className="icon" aria-label="Обновить список копий" onClick={() => refresh(n => n + 1)}>
          <RefreshCw />
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <small>Загружаем список…</small>}
      {data && (
        <>
          <div className="backup-disk">
            <strong><HardDrive /> Диск панели</strong>
            <span>Свободно {format(data.free)} из {format(data.total)}</span>
            <meter min={0} max={data.total} value={data.total - data.free} aria-label="Занято на диске" />
            <small>Копии и предыдущие установки занимают {format(sum(copies))}</small>
          </div>
          <small>Храним две последние копии. Перед удалением старых проверяем обе.</small>
          {!copies.length && <p>Пока нет локальных копий.</p>}
          {copies.map(row => (
            <div className="backup-entry" key={row.id}>
              <Archive />
              <div>
                <strong>{new Date(row.created * 1000).toLocaleString('ru-RU')}</strong>
                <small>
                  {row.invalid ? 'Требует проверки' : row.compressed ? 'Gzip' : 'Без сжатия'} · {format(row.bytes)}
                  {row.previous > 0 && ' + версия ' + format(row.previous)}
                </small>
                <small>{row.id}{job?.action === 'verify' && job.id === row.id && job.ok && ' · Проверено'}</small>
              </div>
              <button disabled={posting || !!active || !!pending} onClick={() => submit('verify', row.id)}>
                <ShieldCheck /> Проверить
              </button>
            </div>
          ))}
          {invalid && <p role="alert">Очистка заблокирована. Проверьте неполные или чужие копии на хосте.</p>}
          {active ? <p role="status">{labels[active][0]}</p> : job && (
            job.error ? <p role="alert">{job.error}</p> : <p role="status">{labels[job.action][1]}</p>
          )}
          {!posting && !active && (pending ? (
            <div className="backup-confirm">
              <p>{pending === 'create'
                ? 'Создать копию? Панель и мониторинг временно остановятся. После запуска останутся две последние копии.'
                : 'Удалить старые копии, предыдущие установки и связанные неиспользуемые тома и образы? Отменить удаление нельзя.'}</p>
              <div className="backup-actions">
                <button onClick={() => confirm(undefined)}>Отмена</button>
                <button className="primary" onClick={() => submit(pending)}>
                  {pending === 'create' ? 'Создать с остановкой' : 'Удалить старые копии'}
                </button>
              </div>
            </div>
          ) : (
            <div className="backup-actions">
              <button className="secondary" disabled={invalid} onClick={() => confirm('create')}>Создать копию</button>
              {expired.length > 0 && (
                <button disabled={invalid} onClick={() => confirm('cleanup')}>Очистить · {format(sum(expired))}</button>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  )
}
