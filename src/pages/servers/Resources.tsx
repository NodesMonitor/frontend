import {
  ArrowDownLeft,
  ArrowUpRight,
  ChartNoAxesCombined,
  Database,
  HardDrive,
  Network,
  Server,
  Gauge,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { api } from '../../shared/api/client'
import { bytes, percent } from '../../shared/format'
import {
  networkTotal,
  rate,
  type Counters,
  type Sample,
  type Snapshot,
} from '../../entities/fleet/model'

export function ResourcePanel({ id, received }: { id: string; received: string | null }) {
  const [detail, setDetail] = useState<Sample>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    const timeout = window.setTimeout(() => request.abort('timeout'), 10000)
    api<Snapshot>('/metrics/' + encodeURIComponent(id), undefined, request.signal)
      .then((frame) => {
        if (request.signal.aborted) return
        setDetail(frame.sample ?? undefined)
        setFailed(!frame.sample)
      })
      .catch(() => {
        if (!request.signal.aborted || request.signal.reason === 'timeout') setFailed(true)
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      request.abort()
    }
  }, [id, received, attempt])
  if (failed)
    return (
      <p role="alert">
        Не удалось загрузить показатели сервера.{' '}
        <button
          onClick={() => {
            setFailed(false)
            setDetail(undefined)
            retry((n) => n + 1)
          }}
        >
          Повторить
        </button>
      </p>
    )
  return detail ? <Resources s={detail} /> : <p role="status">Загружаем показатели…</p>
}

function speed(c: Counters, direction: 'input' | 'output') {
  const value = rate(c, direction)
  return value == null ? 'Нет данных' : bytes(value) + '/с'
}

function Transfer({ c, disk = false }: { c: Counters; disk?: boolean }) {
  return (
    <div className="transfer">
      <div>
        <small>
          <ArrowDownLeft />
          {disk ? 'Чтение' : 'Приём'}
        </small>
        <strong>{speed(c, 'input')}</strong>
        {!disk && <small>{bytes(c.input_bytes)}</small>}
      </div>
      <div>
        <small>
          <ArrowUpRight />
          {disk ? 'Запись' : 'Передача'}
        </small>
        <strong>{speed(c, 'output')}</strong>
        {!disk && <small>{bytes(c.output_bytes)}</small>}
      </div>
    </div>
  )
}

function Load({ s }: { s: Sample }) {
  const swap =
    s.swap_total_bytes && s.swap_used_bytes != null
      ? (100 * s.swap_used_bytes) / s.swap_total_bytes
      : undefined
  return (
    <div className="load-pair">
      <section>
        <h3>
          <ChartNoAxesCombined />
          Средняя нагрузка
        </h3>
        <div className="load-values">
          {[1, 5, 15].map((n, i) => (
            <div key={n}>
              <strong>
                {s.load_average?.[i]?.toLocaleString('ru', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }) ?? '—'}
              </strong>
              <small>{n} мин</small>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>
          <Database />
          SWAP
        </h3>
        <strong>{s.swap_total_bytes === 0 ? 'Отключён' : percent(swap)}</strong>
        {swap != null && (
          <>
            <progress aria-label="Занято SWAP" max={100} value={swap} />
            <small>
              {bytes(s.swap_used_bytes)} из {bytes(s.swap_total_bytes)}
            </small>
          </>
        )}
      </section>
    </div>
  )
}

function Disks({ disks }: { disks: Sample['disks'] }) {
  return (
    <>
      <h3>
        <HardDrive />
        Диски{' '}
        {disks && (
          <small>Замер в {new Date(disks.measured_unix_ms).toLocaleTimeString('ru')}</small>
        )}
      </h3>
      <div className="resource-list">
        {disks?.filesystems?.map((v) => {
          const used = (100 * v.used_bytes) / v.total_bytes
          return (
            <section key={v.mount}>
              <div className="resource-heading">
                <b>
                  {v.mount} · {v.type}
                </b>
                <b>{percent(used)}</b>
              </div>
              <progress aria-label={'Занято на ' + v.mount} max={100} value={used} />
              <div className="resource-heading">
                <small>
                  Занято {bytes(v.used_bytes)} из {bytes(v.total_bytes)}
                </small>
                <small>Доступно {bytes(v.available_bytes)}</small>
              </div>
            </section>
          )
        }) ?? <small>Нет данных о файловых системах</small>}
        {disks?.devices?.map((v) => (
          <section key={v.name} className="device">
            <b>{v.name}</b>
            <Transfer c={v.io} disk />
          </section>
        )) ?? <small>Нет данных о дисковых операциях</small>}
      </div>
    </>
  )
}

export function Resources({ s }: { s: Sample }) {
  const info = s.system
  const agent = s.agent_usage
  return (
    <div className="resources">
      <Load s={s} />
      <h3>
        <Network />
        Сеть
      </h3>
      {s.interfaces?.length ? (
        <div className="resource-list">
          {s.interfaces.map((n) => (
            <section key={n.index} className="device">
              <b>{n.name}</b>
              <Transfer c={n.traffic} />
            </section>
          ))}
          <div className="resource-heading">
            <small>Всего по счётчикам интерфейсов</small>
            <b>{bytes(networkTotal(s.interfaces))}</b>
          </div>
        </div>
      ) : (
        <small>Нет данных об интерфейсах</small>
      )}
      <Disks disks={s.disks} />
      <h3>
        <Server />
        Система
      </h3>
      <dl>
        <dt>ОС</dt>
        <dd>{info?.os || 'Нет данных'}</dd>
        <dt>Ядро</dt>
        <dd>{info?.kernel || 'Нет данных'}</dd>
        <dt>Архитектура</dt>
        <dd>{info?.architecture || 'Нет данных'}</dd>
        <dt>Процессор</dt>
        <dd>{info?.cpu_model || 'Нет данных'}</dd>
        <dt>Логических CPU</dt>
        <dd>{info?.logical_cpus ?? 'Нет данных'}</dd>
      </dl>
      <h3>
        <Gauge />
        Ресурсы агента
      </h3>
      <dl>
        <dt>CPU от одного ядра</dt>
        <dd>
          {agent?.cpu_percent == null
            ? 'Нет данных'
            : agent.cpu_percent.toLocaleString('ru', { maximumFractionDigits: 4 }) + ' %'}
        </dd>
        <dt>Память RSS</dt>
        <dd>{bytes(agent?.rss_bytes)}</dd>
        <dt>Сеть контейнера</dt>
        <dd>
          {agent?.traffic
            ? '↓ ' + speed(agent.traffic, 'input') + ' · ↑ ' + speed(agent.traffic, 'output')
            : 'Нет данных'}
        </dd>
        {agent?.buffer_writable === false && (
          <>
            <dt>Буфер</dt>
            <dd role="alert">Запись недоступна. При обрыве связи возможна потеря данных.</dd>
          </>
        )}
        {agent?.buffer_writable !== false && agent?.buffer_bytes != null && (
          <>
            <dt>Буфер на диске</dt>
            <dd>
              {bytes(agent.buffer_bytes)}
              {agent.buffer_limit_bytes != null && <> из {bytes(agent.buffer_limit_bytes)}</>}
            </dd>
          </>
        )}
        {agent?.buffer_samples != null && (
          <>
            <dt>Пакетов в очереди</dt>
            <dd>{agent.buffer_samples.toLocaleString('ru')}</dd>
          </>
        )}
        {agent?.dropped_samples != null && (
          <>
            <dt>Потеряно из буфера</dt>
            <dd className={agent.dropped_samples ? 'buffer-loss' : undefined}>
              {agent.dropped_samples.toLocaleString('ru')}
            </dd>
          </>
        )}
      </dl>
      {agent?.buffer_samples != null && (
        <small className="buffer-note">
          Очередь на момент замера, до отправки пакета. Потери указаны за всё время работы буфера.
        </small>
      )}
    </div>
  )
}
