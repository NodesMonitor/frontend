import { useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { api } from '../../shared/api/client'
import { base, type Channel } from './model'

export function TelegramSettings({ initial, refresh }: { initial: Channel; refresh: () => void }) {
  const [channel, setChannel] = useState(initial)
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const [notice, inform] = useState('')
  const [removing, confirm] = useState(false)
  const [edited, change] = useState(false)
  const token = useRef<HTMLInputElement>(null)
  async function action(kind: 'save' | 'test' | 'remove', data?: FormData) {
    const topic = String(data?.get('message_thread_id') ?? '').trim()
    if (topic && (!/^[1-9]\d*$/.test(topic) || Number(topic) > 2147483647)) {
      fail('ID топика должен быть целым числом от 1 до 2147483647')
      return
    }
    working(true)
    fail('')
    inform('')
    try {
      if (kind === 'save') {
        const updated = await api<Channel>(base, {
          enabled: data?.has('enabled'),
          chat_id: String(data?.get('chat_id')).trim(),
          message_thread_id: topic ? Number(topic) : null,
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
        setChannel({ enabled: false, chat_id: '', message_thread_id: null })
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
        Нажмите «Старт» в чате с ботом или добавьте его в группу. Для отправки в тему
        супергруппы укажите ID топика.
      </p>
      <form
        key={channel.chat_id + ':' + channel.message_thread_id}
        onSubmit={(e) => {
          e.preventDefault()
          action('save', new FormData(e.currentTarget))
        }}
        onChange={() => {
          change(true)
          fail('')
          inform('')
          confirm(false)
        }}
      >
        <div className="telegram-target">
          <label>
            ID чата
            <input
              name="chat_id"
              required
              disabled={busy}
              autoComplete="off"
              maxLength={20}
              defaultValue={channel.chat_id}
              placeholder="Например, -100…"
            />
          </label>
          <label>
            ID топика
            <input
              name="message_thread_id"
              inputMode="numeric"
              disabled={busy}
              autoComplete="off"
              defaultValue={channel.message_thread_id ?? ''}
              placeholder="Необязательно"
            />
          </label>
        </div>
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
