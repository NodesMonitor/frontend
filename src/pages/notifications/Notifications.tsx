import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Cpu, HardDrive, MemoryStick, Send, History, BellRing } from 'lucide-react'
import { api } from '../../shared/api/client'
import { useSeries } from '../../shared/hooks/useSeries'

const metrics = {
  cpu: ['CPU', Cpu],
  ram: ['RAM', MemoryStick],
  disk: ['Диски', HardDrive],
} as const
type Metric = keyof typeof metrics
type Rule = { enabled: boolean; threshold: number; hold_minutes: number }
type Channel = { enabled: boolean; chat_id: string }
const states = { pending: 'В очереди', sent: 'Отправлено', failed: 'Ошибка', cancelled: 'Отменено' }
type Delivery = {
  id: number
  state: keyof typeof states
  attempts: number
  message: string
  created_at: string
  error: string | null
  next_at: string | null
  sent_at: string | null
}
const base = '/api/notifications'

function RuleCard({ source, initial }: { source: Metric; initial: Rule }) {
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

function Telegram({ initial, refresh }: { initial: Channel; refresh: () => void }) {
  const [channel, setChannel] = useState(initial)
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const [notice, inform] = useState('')
  const [removing, confirm] = useState(false)
  const [edited, change] = useState(false)
  const token = useRef<HTMLInputElement>(null)
  async function action(kind: 'save' | 'test' | 'remove', data?: FormData) {
    working(true)
    fail('')
    inform('')
    try {
      if (kind === 'save') {
        const updated = await api<Channel>(base, {
          enabled: data?.has('enabled'),
          chat_id: String(data?.get('chat_id')).trim(),
          token: token.current?.value.trim() || null,
        })
        setChannel(updated)
        change(false)
        inform('Настройки сохранены')
      } else if (kind === 'test') {
        await api(base + '/test', {})
        inform('Проверка добавлена в очередь. Результат появится в истории.')
      } else {
        await api(base + '/remove', {})
        setChannel({ enabled: false, chat_id: '' })
        change(false)
        inform('Канал удалён')
      }
      refresh()
    } catch (err) {
      fail((err as Error).message)
    } finally {
      if (token.current) token.current.value = ''
      working(false)
      confirm(false)
    }
  }
  return (
    <section className="surface telegram">
      <div className="heading">
        <h2 className="card-title">
          <span className="glyph">
            <Send />
          </span>
          Telegram
        </h2>
        <small>
          {channel.enabled ? 'Включён' : channel.chat_id ? 'Приостановлен' : 'Не настроен'}
        </small>
      </div>
      <p>
        Откройте диалог с ботом и нажмите «Старт» или добавьте его в группу. Укажите числовой ID
        чата.
      </p>
      <form
        key={channel.chat_id}
        onSubmit={(e) => {
          e.preventDefault()
          action('save', new FormData(e.currentTarget))
        }}
        onChange={() => {
          change(true)
          inform('')
          confirm(false)
        }}
      >
        <label>
          ID чата
          <input
            name="chat_id"
            required
            disabled={busy}
            autoComplete="off"
            maxLength={20}
            defaultValue={channel.chat_id}
            placeholder="Например, −100…"
          />
        </label>
        <label>
          Токен бота
          <input
            ref={token}
            type="password"
            autoComplete="new-password"
            maxLength={121}
            disabled={busy}
            required={!channel.chat_id}
            placeholder={channel.chat_id ? 'Сохранён · введите для замены' : 'Токен от BotFather'}
          />
        </label>
        <small>
          При смене чата введите токен заново. Изменение канала отменит ожидающие отправки.
        </small>
        <label className="toggle">
          <input
            disabled={busy}
            name="enabled"
            type="checkbox"
            role="switch"
            defaultChecked={channel.enabled}
          />
          Отправлять уведомления
        </label>
        <div className="channel-actions">
          <button className="primary" disabled={busy}>
            Сохранить
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy || edited || !channel.enabled}
            onClick={() => action('test')}
          >
            Отправить тест
          </button>
        </div>
      </form>
      {channel.chat_id &&
        (removing ? (
          <div className="channel-actions">
            <button className="danger" disabled={busy} onClick={() => action('remove')}>
              Удалить токен и канал
            </button>
            <button onClick={() => confirm(false)}>Отмена</button>
          </div>
        ) : (
          <button className="danger" disabled={busy} onClick={() => confirm(true)}>
            Удалить канал
          </button>
        ))}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

function HistoryList({ revision }: { revision: string }) {
  const [offset, setOffset] = useState(0)
  const { data, failed, retry } = useSeries<Delivery[]>(
    base + '/history?offset=' + offset,
    revision,
    10000,
  )
  return (
    <section className="surface delivery">
      <h2 className="card-title">
        <span className="glyph">
          <History />
        </span>
        История доставки
      </h2>
      {failed ? (
        <p role="alert">
          История недоступна <button onClick={retry}>Повторить</button>
        </p>
      ) : !data ? (
        <p>Загружаем…</p>
      ) : (
        !data.length && <p>Здесь появятся результаты тестов и отправки уведомлений в Telegram.</p>
      )}
      <div className="delivery-list">
        {data?.map((item) => (
          <div key={item.id}>
            <div className="heading">
              <b className={'delivery-' + item.state}>{states[item.state]}</b>
              <small>{new Date(item.sent_at || item.created_at).toLocaleString('ru')}</small>
            </div>
            <p>{item.message}</p>
            <small>
              Попыток · {item.attempts}
              {item.next_at &&
                item.attempts > 0 &&
                ' · Повтор ' + new Date(item.next_at).toLocaleTimeString('ru')}
            </small>
            {item.error && <small className="danger">{item.error}</small>}
          </div>
        ))}
      </div>
      {(offset > 0 || data?.length === 25) && (
        <div className="channel-actions">
          <button disabled={!offset} onClick={() => setOffset(offset - 25)}>
            Назад
          </button>
          <button disabled={data?.length !== 25} onClick={() => setOffset(offset + 25)}>
            Далее
          </button>
        </div>
      )}
    </section>
  )
}

export function Notifications() {
  const [model, load] = useState<{ rules: Record<Metric, Rule>; channel: Channel }>()
  const [failed, fail] = useState(false)
  const [retry, again] = useState(0)
  const [revision, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fail(false)
    Promise.all([
      api<Record<Metric, Rule>>('/api/rules', undefined, controller.signal),
      api<Channel>(base, undefined, controller.signal),
    ])
      .then(([rules, channel]) => {
        if (!controller.signal.aborted) load({ rules, channel })
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [retry])
  if (failed)
    return (
      <p role="alert">
        Настройки недоступны <button onClick={() => again(retry + 1)}>Повторить</button>
      </p>
    )
  if (!model) return <p>Загружаем настройки…</p>
  return (
    <div className="notifications">
      <h2 className="card-title">
        <BellRing />
        Правила проекта
      </h2>
      <p>
        Правила действуют на все серверы. Для дисков каждая точка монтирования проверяется отдельно.
      </p>
      <div className="rule-grid">
        {(Object.keys(metrics) as Metric[]).map((source) => (
          <RuleCard key={source} source={source} initial={model.rules[source]} />
        ))}
      </div>
      <small>
        0 минут — с первого превышения. Два замера подряд в пределах нормы закрывают инцидент.
        Изменение правила завершает его активные инциденты.
      </small>
      <p>
        В панели события всегда доступны в разделе <a href="#incidents">«Инциденты»</a>. Telegram
        получает сообщения об открытии и закрытии, включая Heartbeat и TCP.
      </p>
      <div className="channel-grid">
        <Telegram initial={model.channel} refresh={() => refresh((n) => n + 1)} />
        <HistoryList revision={String(revision)} />
      </div>
    </div>
  )
}
