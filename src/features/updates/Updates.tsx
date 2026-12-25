import { BulkUpdates, EnableUpdates, UpdateButton } from './BundleUpdates'
import { Credentials } from './Credentials'
import { type ReactNode, useState } from 'react'
import { ArrowUpCircle, History } from 'lucide-react'
import { api } from '../../shared/api/client'
import { type Machine } from '../../entities/fleet/model'
import { Dialog } from '../../shared/ui'
import { useSeries } from '../../shared/hooks/useSeries'

const components = { agent: 'Agent', helper: 'Helper' }
type Component = keyof typeof components
type Device = {
  target?: string | null
  node_id: string
  arch: string
  agent: string
  helper: string
  seen_at: string
}
type Release = { component: Component; version: string; arch: string }
type Job = {
  id: string
  node_id: string
  component: Component
  version: string
  previous: string
  installed: string | null
  initiator: string
  stage: string
  reason: string
  rolled_back: boolean
  created_at: string
  finished_at: string | null
}
type Report = {
  devices: Device[]
  releases: Release[]
  jobs: Job[]
  audit: { seq: number; job_id: string; stage: string; recorded_at: string }[]
}
const stages: Record<string, string> = {
  queued: 'В очереди',
  delivered: 'Отправлено на ноду',
  checking: 'Проверка пакета',
  applying: 'Установка',
  verifying: 'Ожидание сигнала',
  rolling_back: 'Откат',
  succeeded: 'Установлено',
  failed: 'Ошибка',
}
const errors: Record<string, string> = {
  untrusted: 'Подпись не прошла проверку',
  digest: 'Не совпала контрольная сумма',
  incompatible: 'Несовместимый пакет',
  download: 'Не удалось скачать пакет',
  storage: 'Ошибка записи на диск',
  apply: 'Ошибка установки',
  timeout: 'Новая версия не подтвердила связь вовремя',
  interrupted: 'Установка прервана',
  rollback_failed: 'Не удалось восстановить прошлую версию. Проверьте ноду вручную',
  busy: 'Нода занята',
  invalid: 'Некорректное задание',
  helper_unavailable: 'Helper недоступен',
  revoked: 'Доступ отозван',
}
const base = '/api/updates'
const localTime = (iso: string) => new Date(iso).toLocaleString('ru')
const compare = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })

function NodeUpdates({ node, report, refresh }: { node: Machine; report: Report; refresh: () => void }) {
  const device = report.devices.find((d) => d.node_id === node.id)
  const jobs = report.jobs.filter((j) => j.node_id === node.id)
  const current = jobs[0]
  const active = current && !current.finished_at
  const [target, select] = useState<Release>()
  const [error, fail] = useState('')
  const [busy, working] = useState(false)
  const online = device && Date.now() - Date.parse(device.seen_at) < 45000
  const available = report.releases
    .filter(
      (r) =>
        device &&
        r.arch === device.arch &&
        r.version.split('.')[0] === device[r.component].split('.')[0] &&
        compare(r.version, device[r.component]) > 0,
    )
    .sort((a, b) => compare(b.version, a.version))
  function close() {
    select(undefined)
    fail('')
  }
  async function start() {
    if (!target || busy) return
    working(true)
    try {
      await api(base + '/' + node.id, { component: target.component, version: target.version })
      close()
      refresh()
    } catch (err) {
      fail((err as Error).message)
    } finally {
      working(false)
    }
  }
  return (
    <div className="node-updates">
      <div className="update-actions" aria-live="polite">
        {active ? (
          <strong>
            {components[current.component]} {current.version} · {stages[current.stage]}
          </strong>
        ) : !device ? (
          node.enrolled_at ? (
            <EnableUpdates id={node.id} />
          ) : (
            <small>Сначала подключите агент</small>
          )
        ) : !online ? (
          <small>Ждём свежий сигнал от ноды</small>
        ) : device.target ? (
          <UpdateButton
            target={{ node_id: node.id, name: node.name, version: device.target }}
            refresh={refresh}
            component={
              device.helper === device.target
                ? 'Agent'
                : device.agent === device.target
                  ? 'Helper'
                  : 'Helper и Agent'
            }
          />
        ) : available.length === 0 ? (
          <small>Нет новых версий для {device.arch}</small>
        ) : (
          (['agent', 'helper'] as const).map((component) => {
            const latest = available.find((r) => r.component === component)
            return (
              latest && (
                <button
                  key={component}
                  className="secondary"
                  disabled={busy}
                  onClick={() => select(latest)}
                >
                  <ArrowUpCircle size={18} />
                  Обновить {components[component]} до {latest.version}
                </button>
              )
            )
          })
        )}
      </div>
      {device?.target && online && !active && (
        <details className="update-log">
          <summary>Обновить отдельный компонент</summary>
          <div className="update-actions">
            {(['agent', 'helper'] as const).map((component) => {
              const latest = available.find((r) => r.component === component)
              return (
                latest && (
                  <button key={component} onClick={() => select(latest)}>
                    {components[component]} до {latest.version}
                  </button>
                )
              )
            })}
          </div>
        </details>
      )}
      {current && (
        <details className="update-log">
          <summary>
            <History size={17} />
            Журнал ({jobs.length}) · {components[current.component]} {current.version} ·{' '}
            {current.rolled_back ? 'Выполнен откат' : stages[current.stage]}
          </summary>
          {jobs.map((j) => (
            <article key={j.id}>
              <strong>
                {components[j.component]} {j.previous} → {j.version} · {stages[j.stage]}
              </strong>
              <span>
                {j.rolled_back ? 'Выполнен откат. ' : ''}
                {j.installed ? 'Версия после операции ' + j.installed : ''}
              </span>
              {j.reason && (
                <span className="update-error">
                  {errors[j.reason] || 'Не удалось завершить задание'}
                </span>
              )}
              <small>
                {j.initiator} · {localTime(j.created_at)}
                {j.finished_at && ' — ' + localTime(j.finished_at)}
              </small>
              <small>Задание {j.id}</small>
              {report.audit
                .filter((a) => a.job_id === j.id)
                .reverse()
                .map((a) => (
                  <small key={a.seq}>
                    {localTime(a.recorded_at)} · {stages[a.stage]}
                  </small>
                ))}
            </article>
          ))}
        </details>
      )}
      {target && device && (
        <Dialog close={close}>
          <h2 id="modal-heading">Обновить {components[target.component]}?</h2>
          <p>
            {node.name} · {device.arch}
          </p>
          <label>
            Целевая версия
            <select
              value={target.version}
              onChange={(e) =>
                select(
                  available.find(
                    (r) => r.component === target.component && r.version === e.target.value,
                  ),
                )
              }
            >
              {available
                .filter((r) => r.component === target.component)
                .map((r) => (
                  <option key={r.version} value={r.version}>
                    {device[r.component]} → {r.version}
                  </option>
                ))}
            </select>
          </label>
          <p>
            Компонент перезапустится. Если нода не подтвердит новую версию, Helper попытается
            восстановить предыдущую.
          </p>
          {error && (
            <p role="alert" className="update-error">
              {error}
            </p>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              !!active ||
              !online ||
              !available.some((r) => r.component === target.component && r.version === target.version)
            }
            onClick={start}
          >
            {busy ? 'Отправка…' : 'Запустить обновление'}
          </button>
        </Dialog>
      )}
    </div>
  )
}
export function Updates({
  nodes,
  renderNode,
  refreshNodes,
}: {
  nodes: Machine[]
  refreshNodes: () => void
  renderNode: (n: Machine) => ReactNode
}) {
  const { data, failed, retry } = useSeries<Report>(base, undefined, 5000)
  return (
    <section className="surface agents">
      {!data && (
        <div className="node-updates">
          {failed ? (
            <button onClick={retry}>Не удалось загрузить обновления. Повторить</button>
          ) : (
            'Проверяем версии…'
          )}
        </div>
      )}
      {data && (
        <BulkUpdates
          refresh={retry}
          targets={nodes.flatMap((node) => {
            const device = data.devices.find((d) => d.node_id === node.id)
            return device?.target &&
              Date.now() - Date.parse(device.seen_at) < 45000 &&
              !data.jobs.some((job) => job.node_id === node.id && !job.finished_at)
              ? [{ node_id: node.id, name: node.name, version: device.target }]
              : []
          })}
        />
      )}
      {nodes.map((n) => (
        <div key={n.id} className="update-row">
          {renderNode(n)}
          <Credentials node={n} refresh={refreshNodes} />
          {data && <NodeUpdates node={n} report={data} refresh={retry} />}
        </div>
      ))}
    </section>
  )
}
