import { useEffect, useState } from 'react'
import { ListFilter, Trash2 } from 'lucide-react'
import { api } from '../../shared/api/client'
import type { Job } from './model'

const parts = [
  ['blocklist_table', 'Таблица IP-адресов в nftables'],
  ['blocklist_units', 'Служба или таймер обновления списка'],
  ['blocklist_files', 'Служебные файлы или кэш списка'],
]

export function LegacyBlocklist({
  node,
  name,
  job,
  supported,
  disabled,
  refresh,
}: {
  node: string
  name: string
  job?: Job
  supported: boolean
  disabled: boolean
  refresh: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [expired, setExpired] = useState(false)
  const check =
    job?.settings.blocklist && job.operation === 'host_check' && job.stage === 'ready' ? job : undefined
  const found = parts.filter(([key]) => check?.progress.completed?.includes(key))
  const deadline = check?.finished_at ? Date.parse(check.finished_at) + 600000 : 0
  const ready = found.length > 0 && !expired && Date.now() < deadline
  useEffect(() => {
    if (!deadline) return
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, deadline - Date.now()))
    return () => window.clearTimeout(timer)
  }, [deadline])

  async function submit(remove: boolean) {
    if (remove && (!confirmed || !ready || !check || Date.now() >= deadline)) return
    setBusy(true)
    setError('')
    try {
      await api(
        '/api/applications/' + node + '/blocklist/' + (remove ? 'remove' : 'check'),
        remove ? { check_id: check!.id, confirmed: true } : {},
      )
      refresh()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <section className="rn-clean" aria-label="Старый список блокировок">
      <strong className="rn-clean-title">
        <ListFilter size={18} />
        Старый список блокировок IP
      </strong>
      {!supported ? (
        <p>
          Для очистки обновите Helper до 0.5.4 в разделе <a href="#agents">«Агенты»</a>.
        </p>
      ) : (
        <fieldset disabled={disabled || busy}>
          <small>
            Только список старого скрипта Remnanode. Правила UFW, SSH и другие таблицы сохранятся.
          </small>
          {ready && (
            <>
              <ul>
                {found.map(([key, text]) => (
                  <li key={key}>{text}</li>
                ))}
              </ul>
              <label className="rn-toggle">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={e => setConfirmed(e.target.checked)}
                />
                Удалить список и отключить его обновление на «{name}».
              </label>
            </>
          )}
          {expired && found.length > 0 && <p>Прошло 10 минут. Проверьте список ещё раз.</p>}
          {disabled && <p>Дождитесь подключения Helper.</p>}
          <footer>
            {ready && (
              <button className="rn-remove" disabled={!confirmed} onClick={() => submit(true)}>
                <Trash2 size={16} />
                Удалить старые правила
              </button>
            )}
            <button onClick={() => submit(false)}>
              {busy ? 'Отправляем…' : check ? 'Проверить ещё раз' : 'Проверить старый список'}
            </button>
          </footer>
          {error && <p role="alert">{error}</p>}
        </fieldset>
      )}
    </section>
  )
}
