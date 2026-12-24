import { useState } from 'react'
import { History } from 'lucide-react'
import { useSeries } from '../../shared/hooks/useSeries'
import { base } from './model'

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

export function DeliveryHistory({ revision }: { revision: string }) {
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
