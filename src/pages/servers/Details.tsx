import { type ReactNode } from 'react'
import {
  ArrowLeft,
  Boxes,
  Clock3,
  Cpu,
  KeyRound,
  MemoryStick,
  Activity,
  Pencil,
  RadioTower,
  Trash2,
} from 'lucide-react'
import { percent, uptime } from '../../shared/format'
import { ram as memory, type Machine } from '../../entities/fleet/model'
import { Badge, Favorite } from '../../entities/fleet/indicators'
import { ResourcePanel, Resources } from './Resources'
import { History } from './History'
import { SignalSummary } from '../../entities/availability/Signals'

function Metric({
  icon,
  label,
  value,
  note,
  progress,
}: {
  icon: ReactNode
  label: string
  value: string
  note?: string
  progress?: number
}) {
  return (
    <article>
      <div>
        {icon}
        {label}
      </div>
      <strong>{value}</strong>
      {progress != null && <progress aria-label={label} max={100} value={progress} />}
      {note && <small>{note}</small>}
    </article>
  )
}

export function Details({
  node,
  back,
  action,
}: {
  node: Machine
  back: () => void
  action: (kind: 'edit' | 'delete' | 'pin' | 'token' | 'revoke' | 'tcp') => void
}) {
  const s = node.sample
  const status = node.status
  const ram = memory(s)
  const data = node
  const gib = (n: number) => (n / 2 ** 30).toLocaleString('ru', { maximumFractionDigits: 2 })
  return (
    <section className="details">
      <button className="back" onClick={back}>
        <ArrowLeft />К списку
      </button>
      <div className="heading">
        <div>
          <h2>{node.name}</h2>
          {node.ip && <p>{node.ip}</p>}
          <p>
            {[node.group_name, node.country, node.provider].filter(Boolean).join(' · ') ||
              'Без группы'}
          </p>
        </div>
        <div className="tools">
          <Badge status={status} />
          <Favorite node={node} toggle={() => action('pin')} />
        </div>
      </div>
      <div className="detail-actions">
        <button onClick={() => action('edit')}>
          <Pencil />
          Изменить
        </button>
        <button onClick={() => action('tcp')}>
          <RadioTower />
          Настроить TCP
        </button>
        <button onClick={() => (location.hash = 'applications/' + node.id)}>
          <Boxes />
          Приложения
        </button>
        <button className="danger" onClick={() => action('delete')}>
          <Trash2 />
          Удалить
        </button>
      </div>
      {!s && node.tcp_target && <SignalSummary node={node} />}
      {!s && status === 'unknown' && <p>Нет наблюдений</p>}
      {!s && status !== 'unknown' && (
        <div className="empty">
          <Activity />
          <h3>Ждём первый сигнал</h3>
          <p>Выполните команду подключения по SSH на сервере.</p>
        </div>
      )}
      {s && (
        <>
          {status !== 'online' && (
            <p className="warning">
              Последний замер · {new Date(s.measured_unix_ms).toLocaleString('ru')}
            </p>
          )}
          <div className="grid">
            <Metric
              label="Загрузка CPU"
              icon={<Cpu />}
              value={percent(s.cpu_percent)}
              progress={s.cpu_percent}
            />
            <Metric
              label="Память RAM"
              icon={<MemoryStick />}
              value={percent(ram)}
              progress={ram}
              note={
                ram != null
                  ? gib(s.ram_used_bytes!) + ' из ' + gib(s.ram_total_bytes!) + ' ГиБ'
                  : undefined
              }
            />
            <Metric label="Время работы ОС" icon={<Clock3 />} value={uptime(s.uptime_seconds)} />
            <Metric
              label="Последний сигнал"
              icon={<Activity />}
              value={new Date(data.received_at!).toLocaleTimeString('ru')}
              note={new Date(data.received_at!).toLocaleDateString('ru')}
            />
          </div>
          <SignalSummary node={node} />
          <History id={node.id} received={node.received_at} />
          {s.has_resources ? (
            <ResourcePanel id={node.id} received={node.received_at} />
          ) : (
            s.agent_usage && <Resources s={s} />
          )}
          <h3>Компоненты</h3>
          <div className="versions">
            <span>
              Agent <b>v{s.agent_version}</b>
            </span>
            <span>
              Helper <b>{s.helper_version ? 'v' + s.helper_version : 'Нет связи'}</b>
            </span>
          </div>
        </>
      )}
      {!node.enrolled_at && (
        <>
          <p>Если агент уже установлен, выберите «Переподключить» в разделе <a href="#agents">«Агенты»</a>.</p>
          <button className="secondary" onClick={() => action('token')}>
            <KeyRound />
            Выпустить новый токен установки
          </button>
        </>
      )}
      {node.token_active && !node.enrolled_at && (
        <button onClick={() => action('revoke')}>Отозвать токен</button>
      )}
    </section>
  )
}
