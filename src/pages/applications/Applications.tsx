import { useEffect, useState } from 'react'
import {
  Boxes,
  Settings2,
  ShieldCheck,
  Globe,
  Copy,
  Server,
  ArrowRight,
  Check,
  Network,
} from 'lucide-react'
import type { Machine } from '../../entities/fleet/model'
import { api } from '../../shared/api/client'
import { baseDomain, draft, dnsChallenge, prepare, suggestDomain, type State, type Draft } from './model'
import { Progress } from './Progress'
import { LegacyBlocklist } from './LegacyBlocklist'
import { HostSettings } from './HostSettings'
import { DomainField } from './DomainField'
import './applications.css'

const base = '/api/applications'

export function Applications({ nodes, id }: { nodes: Machine[]; id: string }) {
  const [state, set] = useState<State>()
  const [error, warn] = useState(false)
  const [stream, reopen] = useState(0)
  useEffect(() => {
    const source = new EventSource(base + '/live')
    source.onmessage = (e) => {
      set(JSON.parse(e.data))
      warn(false)
    }
    source.onerror = () => warn(true)
    return () => source.close()
  }, [stream])
  const node = nodes.find((n) => n.id === id) || nodes[0]
  return (
    <section className="rn">
      {error && (
        <p role="alert">
          Связь прервана. Восстанавливаем соединение…{' '}
          <button onClick={() => reopen((s) => s + 1)}>Повторить</button>
        </p>
      )}
      {!state && !error && <p>Загружаем настройки…</p>}
      {state && (
        <Installer
          key={node?.id || 'empty'}
          {...{ nodes, node, state }}
          offline={error}
          refresh={() => reopen((s) => s + 1)}
        />
      )}
    </section>
  )
}

function Installer({
  node,
  nodes,
  state,
  offline,
  refresh,
}: {
  node?: Machine
  nodes: Machine[]
  state: State
  offline: boolean
  refresh: () => void
}) {
  const [d, setDraft] = useState(() => draft(state.settings))
  const [root, setRoot] = useState(state.base_domain ?? '')
  const [customDomain, setDomain] = useState<string | null>(null)
  const domain = customDomain ?? (node ? suggestDomain(root, node.id) : '')
  const [tab, open] = useState(0)
  const [secret, key] = useState('')
  const [token, setToken] = useState('')
  const [saveToken, remember] = useState(false)
  const [clear, forget] = useState(false)
  const [message, tell] = useState('')
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const [approved, confirm] = useState(false)
  const [retry, setRetry] = useState('')
  const [check, setCheck] = useState('')
  const [command, setCommand] = useState('')
  const job = state.jobs.find((j) => j.node_id === node?.id)
  const active = !!job && !job.finished_at
  const device = state.devices.find((dev) => dev.node_id === node?.id)
  const ready =
    !!job &&
    job.id === check &&
    job.stage === 'ready' &&
    Date.now() - Date.parse(job.finished_at!) < 600000
  const defaults = draft(state.settings)
  const changed =
    root !== (state.base_domain ?? '') ||
    (Object.keys(defaults) as (keyof Draft)[]).some((k) => defaults[k] !== d[k])
  const available = !!device && Date.now() - Date.parse(device.seen_at) < 45000
  const installed = device?.installed && !active
  const failedInstall = state.jobs.find(
    (j) =>
      j.node_id === node?.id &&
      (device?.retry_id ? j.id === device.retry_id : j.operation === 'install' && j.stage === 'failed'),
  )
  const retrying = !!retry && (!installed || retry === device?.retry_id)
  const canRetry = !!node && available && !offline && !active && (!installed || !!device?.retry_id)
  const dns = dnsChallenge(d)
  const legacy = !!device && !['remnanode-v2', 'remnanode-v3', 'remnanode-v4'].includes(device.package_id)
  const ssh = (ready ? job?.progress.ssh_ports : undefined)?.join(', ')
  const plan = ready ? job?.progress.firewall : ''
  function reset() {
    setCheck('')
    confirm(false)
    warn('')
    tell('')
  }
  function beginRetry() {
    if (!canRetry) return
    const previous = failedInstall?.settings ?? job?.settings ?? { settings: state.settings, domain: '' }
    reset()
    setDraft(draft(previous.settings ?? state.settings))
    setDomain(previous.domain ?? '')
    key('')
    setToken('')
    remember(false)
    forget(false)
    setRetry(device?.retry_id || job!.id)
    open(0)
  }
  function change(patch: Partial<Draft>) {
    reset()
    setDraft({ ...d, ...patch })
  }
  async function act(action: 'save' | 'check' | 'install' | 'upgrade') {
    wait(true)
    warn('')
    tell('')
    try {
      if (action === 'upgrade') {
        const res = await api<{ command: string }>('/api/nodes/' + node!.id + '/upgrade-apps', {})
        setCommand(res.command)
        return
      }
      const p = prepare(d, domain, action === 'save')
      if (action === 'save') {
        const normalized = baseDomain(root)
        await api(base + '/defaults', {
          settings: p.settings,
          base_domain: normalized,
          token: saveToken && d.cloudflare ? token.trim() || null : null,
          clear_token: clear,
        })
        setRoot(normalized)
        tell('Настройки проекта сохранены')
        remember(false)
        forget(false)
        setToken('')
      } else if (action === 'check') {
        confirm(false)
        const res = await api<{ id: string }>(base + '/' + node!.id + '/check', {
          ...p,
          retry_of: retrying ? (device?.retry_id ?? null) : null,
        })
        setCheck(res.id)
      } else if (ready && approved) {
        await api(base + '/' + node!.id + '/install', {
          secret: secret.trim(),
          token: d.cloudflare ? token.trim() || null : null,
          confirmed: true,
          check_id: check,
        })
        reset()
        setRetry('')
        key('')
        setToken('')
        remember(false)
      }
      refresh()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const input = (
    title: string,
    value: string,
    set: (v: string) => void,
    placeholder = '',
    password = false,
  ) => (
    <label>
      {title}
      <input
        value={value}
        onChange={(e) => set(e.target.value)}
        type={password ? 'password' : 'text'}
        placeholder={placeholder}
        autoComplete={password ? 'new-password' : 'off'}
      />
    </label>
  )
  const toggle = (title: string, on: boolean, update: (value: boolean) => void, disabled = false) => (
    <label className="rn-toggle">
      <input
        type="checkbox"
        checked={on}
        disabled={disabled}
        onChange={(e) => update(e.target.checked)}
      />
      {title}
    </label>
  )
  const cfInput = input(
    state.has_token ? 'Заменить токен Cloudflare' : 'Токен Cloudflare',
    token,
    (v) => {
      setToken(v)
      forget(false)
      confirm(false)
    },
    state.has_token ? 'Сохранён в проекте' : 'API Token',
    true,
  )
  const tabs = ['Установка', 'Настройки', 'Порты']
  return (
    <>
      <div className="rn-box">
        <div className="rn-heading">
          <span className="rn-logo">
            <Boxes />
          </span>
          <div>
            <h2>Remnawave Node</h2>
            <small>Docker · Debian и Ubuntu</small>
          </div>
          <select
            aria-label="Сервер"
            value={node?.id || ''}
            disabled={!node || busy}
            onChange={(e) => (location.hash = 'applications/' + e.target.value)}
          >
            {!node && <option value="">Нет серверов</option>}
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </div>
        {!active && (
          <div className="rn-tabs">
            {tabs.map((name, i) => (
              <button
                key={i}
                aria-pressed={tab === i}
                onClick={() => {
                  open(i)
                  warn('')
                  tell('')
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {active ? (
          <>
            {!available && <p role="alert">Нет связи с агентом. Показан последний полученный этап.</p>}
            <Progress job={job} />
          </>
        ) : (
          <>
            <fieldset disabled={busy}>
              {tab === 0 ? (
                <>
                  {!state.enabled ? (
                    <p>Обновите установочный комплект панели и ключ подписи.</p>
                  ) : !node ? (
                    <p>Подключите сервер в разделе «Серверы».</p>
                  ) : legacy && (!installed || job?.stage === 'failed') ? (
                    <>
                      <p>Для DNS-01 и повторной установки нужен Helper 0.5.2 или новее.</p>
                      <a href="#agents">Обновить в разделе «Агенты»</a>
                    </>
                  ) : !retrying &&
                    (installed ||
                      (job?.operation === 'install' &&
                        job.stage === 'failed' &&
                        job.reason !== 'rollback_failed')) ? (
                    <>
                      {job?.stage === 'succeeded' || job?.stage === 'failed' || job?.operation === 'host_check' ? (
                        <Progress job={job} />
                      ) : (
                        <p>На сервере обнаружены файлы ноды.</p>
                      )}
                      {installed && !device.retry_id && (['remnanode-v3', 'remnanode-v4'].includes(device.package_id) ? (
                        <HostSettings key={job?.id} node={node.id} job={job}
                          base={root} current={device.website} defaults={state.settings}
                          disabled={offline || !available} refresh={refresh} />
                      ) : (
                        <p>Для настройки хоста без переустановки обновите Helper до 0.5.3 в разделе <a href="#agents">«Агенты»</a>.</p>
                      ))}
                      {installed && !device.retry_id && (
                        <LegacyBlocklist key={'cleanup-' + job?.id} node={node.id} name={node.name}
                          supported={device.package_id === 'remnanode-v4'} job={job}
                          disabled={offline || !available} refresh={refresh} />
                      )}
                      {(device?.retry_id || !installed) && (
                        <footer>
                          <small>
                            {available
                              ? 'Перед установкой повторно проверим сервер.'
                              : 'Нет связи с агентом.'}
                          </small>
                          <button className="primary" disabled={!canRetry} onClick={beginRetry}>
                            Повторить установку <ArrowRight />
                          </button>
                        </footer>
                      )}
                    </>
                  ) : !device ? (
                    <>
                      <h3>Подготовьте агент и Helper</h3>
                      <p>
                        Для приложений нужен комплект 0.5.2 с ключом этой панели. Если агент только что
                        подключился, дождитесь первого ответа.
                      </p>
                      {node.enrolled_at && (
                        <button className="secondary" onClick={() => act('upgrade')}>
                          Получить команду обновления
                        </button>
                      )}
                      {command && (
                        <>
                          <p>Выполните на сервере по SSH. Регистрация сохранится.</p>
                          <code>{command}</code>
                          <button
                            onClick={() =>
                              navigator.clipboard.writeText(command).then(
                                () => tell('Скопировано'),
                                () => warn('Выделите команду и скопируйте вручную.'),
                              )
                            }
                          >
                            <Copy />
                            Скопировать
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {retrying && (
                        <div className="rn-note">
                          <strong>Повторная установка</strong>
                          <p>
                            Сверьте параметры. После проверки сервера введите SECRET_KEY заново.
                            {installed && ' Сохраним копию прежних файлов перед заменой.'}
                          </p>
                          <button
                            onClick={() => {
                              reset()
                              setRetry('')
                              key('')
                              setToken('')
                            }}
                          >
                            Отменить повтор
                          </button>
                        </div>
                      )}
                      <div className="rn-summary">
                        <button onClick={() => open(1)}>
                          <Globe />
                          <span>
                            <small>Тип установки</small>
                            {d.site
                              ? 'С сайтом · ' +
                                (d.transport === 'tls' ? 'TLS' : 'Reality') +
                                (dns ? ' · DNS-01' : ' · HTTP-01')
                              : 'Без сайта'}
                          </span>
                          <Settings2 />
                        </button>
                        <button onClick={() => open(1)}>
                          <Server />
                          <span>
                            <small>Панель Remnawave</small>
                            {d.panel_ip || 'Указать IPv4'}
                          </span>
                          <Settings2 />
                        </button>
                        <button onClick={() => open(2)}>
                          <Network />
                          <span>
                            <small>Входящие порты</small>SSH {ssh || '22*'} · {d.http ? '80 · ' : ''}
                            {d.tcp} TCP{d.allowUDP ? ' · ' + d.udp + ' UDP' : ''} · API {d.api_port}
                          </span>
                          <Settings2 />
                        </button>
                      </div>
                      {!ssh && <small>* Порт SSH уточним на сервере перед установкой.</small>}
                      {d.site && (
                        <DomainField
                          base={root}
                          value={domain}
                          manualDNS={!d.cloudflare}
                          change={(v) => {
                            reset()
                            setDomain(v)
                          }}
                        />
                      )}
                      {job?.stage === 'failed' && (!retrying || job.operation === 'check') && (
                        <Progress job={job} />
                      )}
                      {!available && (
                        <p role="alert">Нет свежего ответа агента. Дождитесь восстановления связи.</p>
                      )}
                      {ready && (
                        <>
                          <div className="rn-note">
                            <strong>
                              <ShieldCheck />
                              Проверка пройдена · SSH {ssh}
                            </strong>
                            <p>
                              {plan === 'strict'
                                ? 'Чистый сервер. Включим UFW и запретим остальные входящие подключения.'
                                : 'Сохраним действующие правила UFW и добавим правила ноды.'}{' '}
                              Порт {d.api_port}/TCP для API откроем только с {d.panel_ip}.
                            </p>
                            {d.restrict_userns && (
                              <p>
                                Будет запрещено создание пользовательских пространств имён. Это может
                                нарушить работу других программ.
                              </p>
                            )}
                            {d.ipv6 && <p>Включим IPv6 в системе и откроем клиентские порты по IPv6.</p>}
                            {d.site && (
                              <p>
                                Установим Nginx и Certbot, загрузим сайт sleepy-cat.{' '}
                                {d.cloudflare
                                  ? 'Проверим A-запись Cloudflare и создадим её при отсутствии.'
                                  : 'Заранее направьте A-запись домена на ноду.'}
                                {dns
                                  ? ' Для DNS-01 и продления сертификата токен останется на ноде в файле с доступом только для root.'
                                  : ' Для HTTP-01 нужен входящий доступ к TCP/80.'}
                              </p>
                            )}
                            <small>
                              Перед изменением сети сохраним копию. При потере связи вернём настройки UFW
                              и ядра.
                            </small>
                          </div>
                          {input('SECRET_KEY из панели Remnawave', secret, key, 'Для этой ноды', true)}
                          {d.cloudflare && cfInput}
                          {toggle('Подтверждаю установку и изменение сетевых правил', approved, confirm)}
                        </>
                      )}
                      <footer>
                        <small>
                          {changed
                            ? 'Изменения только для этой установки'
                            : 'Значения по умолчанию для проекта'}
                        </small>
                        {ready ? (
                          <button
                            className="primary"
                            disabled={
                              !approved ||
                              !secret.trim() ||
                              (d.cloudflare && !token.trim() && !state.has_token) ||
                              offline ||
                              !available
                            }
                            onClick={() => act('install')}
                          >
                            {retrying ? 'Установить повторно' : 'Установить'} <ArrowRight />
                          </button>
                        ) : (
                          <button
                            className="primary"
                            disabled={!available || offline}
                            onClick={() => act('check')}
                          >
                            Проверить сервер <ArrowRight />
                          </button>
                        )}
                      </footer>
                    </>
                  )}
                </>
              ) : (
                <>
                  {tab === 1 ? (
                    <>
                      <h3>Тип установки</h3>
                      <div className="rn-options">
                        {[false, true].map((site) => (
                          <button
                            key={String(site)}
                            aria-pressed={site === d.site}
                            onClick={() =>
                              change({ site, http: site || d.http, cloudflare: site, acme: 'auto' })
                            }
                          >
                            {site === d.site && <Check />}
                            {site ? 'С сайтом · Selfsteal' : 'Без сайта'}
                          </button>
                        ))}
                      </div>
                      {input(
                        'Базовый домен',
                        root,
                        (v) => {
                          reset()
                          setRoot(v)
                          if (!retrying) setDomain(null)
                        },
                        'example.org',
                      )}
                      <small>
                        Для каждой ноды предложим свой поддомен, например maple482951073.example.org.
                        Оставьте поле пустым для ручного ввода. Имя сервера и действующие сайты сохранятся.
                      </small>
                      {d.site && (
                        <>
                          <h3>Транспорт сайта</h3>
                          <div className="rn-options">
                            {(['reality', 'tls'] as const).map((t) => (
                              <button
                                key={t}
                                aria-pressed={d.transport === t}
                                onClick={() => change({ transport: t })}
                              >
                                {t === 'tls' ? 'TLS · 8080' : 'Reality · 8443'}
                              </button>
                            ))}
                          </div>
                          <small>
                            Локальный порт сайта доступен только на сервере.
                          </small>
                          {input(
                            'Email для сертификата',
                            d.email,
                            (email) => change({ email }),
                            'admin@example.org',
                          )}
                          <h3>Проверка домена для Let’s Encrypt</h3>
                          <div className="rn-options">
                            <button
                              aria-pressed={dns}
                              onClick={() => change({ acme: 'dns-01', cloudflare: true })}
                            >
                              DNS-01 · Cloudflare
                            </button>
                            <button
                              aria-pressed={!dns}
                              onClick={() => change({ acme: 'http-01', cloudflare: false })}
                            >
                              HTTP-01 · Nginx
                            </button>
                          </div>
                          {dns ? (
                            <small>
                              Подтвердим домен временной TXT-записью. Для продления сохраним токен на
                              ноде с правами 0600. Ограничьте его нужной зоной и правами Zone Read и DNS
                              Edit. Порт 80 останется открытым.
                            </small>
                          ) : (
                            <>
                              <small>Let’s Encrypt должен подключаться к ноде по TCP/80.</small>
                              {toggle(
                                'Настроить A-запись через Cloudflare',
                                d.cloudflare,
                                (cloudflare) => change({ cloudflare, acme: 'http-01' }),
                              )}
                            </>
                          )}
                          {d.cloudflare && (
                            <>
                              {cfInput}
                              {toggle(
                                'Сохранить токен в проекте в зашифрованном виде',
                                saveToken,
                                (v) => {
                                  remember(v)
                                  forget(false)
                                },
                              )}
                            </>
                          )}
                        </>
                      )}
                      {state.has_token &&
                        toggle('Удалить сохранённый токен при сохранении проекта', clear, (v) => {
                          forget(v)
                          remember(false)
                        })}
                      {input(
                        'IPv4 панели Remnawave',
                        d.panel_ip,
                        (panel_ip) => change({ panel_ip }),
                        'Например, 192.0.2.10',
                      )}
                      <small>Адрес, с которого панель Remnawave обращается к API ноды.</small>
                      {toggle('Включить IPv6 в ОС и UFW', d.ipv6, (ipv6) => change({ ipv6 }))}
                      {toggle('Ограничить user namespaces', d.restrict_userns, (restrict_userns) =>
                        change({ restrict_userns }),
                      )}
                    </>
                  ) : (
                    <>
                      <h3>Доступ к серверу</h3>
                      <p>
                        SSH · {ssh || '22 по умолчанию'}. Сохраняем фактические порты SSH. Изменять их
                        здесь нельзя.
                      </p>
                      {toggle('HTTP · 80/TCP', d.http, (http) => change({ http }), d.site)}
                      {d.site && (
                        <small>
                          {dns
                            ? 'HTTP остаётся доступным для сайта. Сертификат подтверждаем через DNS.'
                            : 'HTTP требуется для проверки домена и продления сертификата.'}
                        </small>
                      )}
                      {input('Порт API · TCP', d.api_port, (api_port) => change({ api_port }))}
                      <small>Доступ только с {d.panel_ip || 'IPv4 панели Remnawave'}.</small>
                      {input('Клиентские порты TCP', d.tcp, (tcp) => change({ tcp }))}
                      {toggle('Клиентский UDP', d.allowUDP, (allowUDP) => change({ allowUDP }))}
                      {d.allowUDP && input('Клиентские порты UDP', d.udp, (udp) => change({ udp }))}
                      <small>
                        Несколько портов вводите через запятую. Строгий режим применяем только на чистом
                        сервере.
                      </small>
                    </>
                  )}
                  <footer>
                    <button
                      disabled={!changed}
                      onClick={() => {
                        reset()
                        setDraft(draft(state.settings))
                        setRoot(state.base_domain ?? '')
                        if (!retrying) setDomain(null)
                      }}
                    >
                      Сбросить
                    </button>
                    <button
                      className="secondary"
                      disabled={offline || !state.enabled}
                      onClick={() => act('save')}
                    >
                      Сохранить для проекта
                    </button>
                    <button className="primary" onClick={() => open(0)}>
                      К установке
                    </button>
                  </footer>
                </>
              )}
            </fieldset>
          </>
        )}
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      {state.jobs.some((j) => j.node_id === node?.id && j.finished_at) && (
        <details className="rn-log">
          <summary>История заданий</summary>
          {state.jobs
            .filter((j) => j.node_id === node?.id && j.finished_at)
            .map((j) => (
              <Progress job={j} key={j.id} />
            ))}
        </details>
      )}
    </>
  )
}
