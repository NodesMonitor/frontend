import { useState } from 'react'
import { ArrowUpCircle, ShieldCheck } from 'lucide-react'
import { api } from '../../shared/api/client'
import { Dialog, CopyValue } from '../../shared/ui'

type Target = { node_id: string; version: string; name: string }

function submit(targets: Target[]) {
  return api('/api/updates/batch', {
    targets: targets.map(({ node_id, version }) => ({ node_id, version })),
  })
}

export function EnableUpdates({ id }: { id: string }) {
  const [command, set] = useState('')
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  async function load() {
    working(true)
    fail('')
    try {
      const data = await api<{ command: string }>('/api/nodes/' + id + '/enable-updates', {})
      set(data.command)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      working(false)
    }
  }
  return (
    <>
      <button className="secondary" disabled={busy} onClick={load}>
        <ShieldCheck />
        Включить обновления
      </button>
      <small>
        Ждём подтверждения поддержки обновлений от Helper. Для старого комплекта нужен ключ подписи.
      </small>
      {error && (
        <span role="alert" className="update-error">
          {error}
        </span>
      )}
      {command && (
        <Dialog close={() => set('')}>
          <h2 id="modal-heading">Подключить обновления</h2>
          <p>
            Если вы только что установили агент, дождитесь первого сигнала. Если на сервере ещё нет ключа
            обновлений, один раз выполните эту команду в его терминале.
          </p>
          <CopyValue value={command} />
          <p>
            Команда обновит Agent и Helper, установит открытый ключ и сохранит регистрацию. После
            следующего сигнала обновления можно будет запускать здесь.
          </p>
        </Dialog>
      )}
    </>
  )
}

export function UpdateButton({
  target,
  refresh,
  component,
}: {
  target: Target
  refresh: () => void
  component: string
}) {
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  async function update() {
    working(true)
    fail('')
    try {
      await submit([target])
      refresh()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      working(false)
    }
  }
  return (
    <>
      <button className="primary" onClick={update} disabled={busy}>
        <ArrowUpCircle />
        {busy ? 'Запускаем…' : 'Обновить до ' + target.version}
      </button>
      <small>{component} · перезапуск с проверкой связи и откатом при сбое</small>
      {error && (
        <span role="alert" className="update-error">
          {error}
        </span>
      )}
    </>
  )
}

export function BulkUpdates({ targets, refresh }: { targets: Target[]; refresh: () => void }) {
  const [chosen, set] = useState<Target[]>()
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  function close() {
    if (!busy) {
      set(undefined)
      fail('')
    }
  }
  async function update() {
    if (!chosen?.length) return
    working(true)
    fail('')
    try {
      await submit(chosen)
      set(undefined)
      refresh()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      working(false)
    }
  }
  return (
    <>
      {targets.length > 1 && (
        <div className="node-updates">
          <button className="secondary" onClick={() => set(targets.slice(0, 100))}>
            <ArrowUpCircle />
            Обновить несколько серверов
          </button>
        </div>
      )}
      {chosen && (
        <Dialog close={close}>
          <h2 id="modal-heading">Обновить выбранные серверы</h2>
          <p>
            До 100 серверов за раз. Серверы начнут обновление независимо друг от друга. На каждом сначала
            обновится Helper, затем Agent.
          </p>
          {targets.map((t) => {
            const on = chosen.some((c) => c.node_id === t.node_id && c.version === t.version)
            return (
              <label className="update-target" key={t.node_id}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={busy || (!on && chosen.length >= 100)}
                  onChange={() =>
                    set([...chosen.filter((c) => c.node_id !== t.node_id), ...(on ? [] : [t])])
                  }
                />
                {t.name} → {t.version}
              </label>
            )
          })}
          {(error ||
            chosen.some(
              (c) => !targets.some((t) => t.node_id === c.node_id && t.version === c.version),
            )) && (
            <p role="alert" className="update-error">
              {error || 'Список доступных обновлений изменился. Откройте выбор заново.'}
            </p>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              !chosen.length ||
              chosen.some(
                (c) => !targets.some((t) => t.node_id === c.node_id && t.version === c.version),
              )
            }
            onClick={update}
          >
            Обновить ({chosen.length})
          </button>
        </Dialog>
      )}
    </>
  )
}
