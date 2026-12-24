import { useState, type FormEvent } from 'react'
import { RadioTower } from 'lucide-react'
import { type Machine } from '../../entities/fleet/model'
import { Dialog } from '../../shared/ui'

type Props = {
  node: Machine
  nodes?: Machine[]
  close: () => void
  save: (url: string, body: object) => void
  busy: boolean
  error: string
}

export function TcpSettings(props: Props) {
  const [id, select] = useState(props.node.id)
  const n = props.nodes?.find((x) => x.id === id) ?? props.node
  return (
    <Dialog close={props.close}>
      <h2 id="modal-heading">Проверка TCP</h2>
      {props.nodes && props.nodes.length > 1 ? (
        <label className="tcp-node">
          Сервер
          <select disabled={props.busy} value={id} onChange={(e) => select(e.target.value)}>
            {props.nodes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="tcp-name">
          <RadioTower size={18} />
          {n.name}
        </p>
      )}
      <SettingsForm {...props} key={n.id} node={n} />
    </Dialog>
  )
}

function SettingsForm({ node: n, save, busy, error }: Props) {
  const existing = n.tcp_target
  const source = existing.slice(0, existing.lastIndexOf(':')).replace(/^\[|\]$/g, '')
  const [enabled, toggle] = useState(Boolean(existing))
  const [custom, manual] = useState(!n.tcp_peer || (!!source && source !== n.tcp_peer))
  const [invalid, fail] = useState('')
  const targets = existing ? [existing, ...(n.tcp_extra ?? [])] : []
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const url = '/api/nodes/' + n.id + '/tcp'
    if (!enabled) {
      save(url, { enabled: false })
      return
    }
    const host = custom ? String(form.get('host')).trim() : n.tcp_peer
    const ports = String(form.get('ports'))
      .split(',')
      .map((p) => p.trim())
    if (
      ports.length > 5 ||
      !ports.every((p) => /^\d{1,5}$/.test(p) && +p >= 1 && +p <= 65535) ||
      new Set(ports.map(Number)).size !== ports.length
    ) {
      fail('Укажите от 1 до 5 разных портов от 1 до 65535 через запятую.')
      return
    }
    fail('')
    save(url, {
      enabled,
      host,
      ports: ports.map(Number),
      interval: Number(form.get('interval')),
      timeout: Number(form.get('timeout')),
      failures: Number(form.get('failures')),
    })
  }
  return (
    <form className="tcp-config" onSubmit={submit} onChange={() => fail('')}>
      <label className="tcp-enable">
        Проверять доступность портов
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(e) => toggle(e.target.checked)}
        />
      </label>
      <small>Панель подключается к указанным портам снаружи, даже если агент потерял связь.</small>
      {enabled && (
        <>
          {n.tcp_peer ? (
            <label>
              Адрес проверки
              <select
                value={custom ? 'custom' : 'peer'}
                onChange={(e) => manual(e.target.value === 'custom')}
              >
                <option value="peer">{n.tcp_peer} · IP агента</option>
                <option value="custom">Разрешённый адрес вручную</option>
              </select>
            </label>
          ) : (
            <p className="tcp-info">
              Публичный IP агента пока не виден. Дождитесь сигнала. Если нода за NAT, понадобится
              адрес и порт из списка администратора.
            </p>
          )}
          {custom && (
            <label>
              Публичный IP
              <input
                name="host"
                required
                maxLength={45}
                defaultValue={source || n.ip || ''}
                placeholder="IPv4 или IPv6"
              />
            </label>
          )}
          <label>
            Порты
            <input
              name="ports"
              required
              maxLength={40}
              autoComplete="off"
              defaultValue={targets.map((t) => t.slice(t.lastIndexOf(':') + 1)).join(', ') || '443'}
              placeholder="443, 8443"
            />
          </label>
          <small>До пяти портов через запятую. Указывайте только свои сервисы.</small>
          <div className="pair">
            <label>
              Интервал
              <select name="interval" defaultValue={n.tcp_interval || 30}>
                {[30, 60, 120, 300].map((v) => (
                  <option key={v} value={v}>
                    {v === 30 ? '30 секунд' : v / 60 + ' мин'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Таймаут
              <select name="timeout" defaultValue={n.tcp_timeout || 3}>
                {[1, 2, 3].map((v) => (
                  <option key={v} value={v}>
                    {v} с
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Ошибок подряд до инцидента
            <select name="failures" defaultValue={existing ? n.tcp_failures : 3}>
              {[1, 2, 3, 4, 5].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {existing && !enabled && (
        <p>Проверки прекратятся. Панель закроет активные инциденты TCP и сохранит историю.</p>
      )}
      {(invalid || error) && <p role="alert">{invalid || error}</p>}
      <button type="submit" className="primary" disabled={busy || (!enabled && !existing)}>
        {busy ? 'Сохранение…' : !enabled && existing ? 'Отключить проверку' : 'Сохранить'}
      </button>
    </form>
  )
}
