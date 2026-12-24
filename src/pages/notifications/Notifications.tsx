import { BellRing } from 'lucide-react'
import { metrics, type Metric } from './model'
import { RuleCard } from './RuleCard'
import { TelegramSettings } from './TelegramSettings'
import { DeliveryHistory } from './DeliveryHistory'
import { useNotifications } from './useNotifications'

export function Notifications() {
  const { model, failed, retry, revision, refresh } = useNotifications()
  if (failed)
    return (
      <p role="alert">
        Настройки недоступны <button onClick={retry}>Повторить</button>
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
        <TelegramSettings initial={model.channel} refresh={refresh} />
        <DeliveryHistory revision={String(revision)} />
      </div>
    </div>
  )
}
