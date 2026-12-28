import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { api } from '../../shared/api/client'
import { suggestDomain, validDomain, type HostProfile, type Job, type Settings, type Website } from './model'
import { DomainField } from './DomainField'

const groups = [
  ['transport', 'TCP и очереди', 'BBR или CUBIC, fq или fq_codel, таймауты и резерв портов'],
  ['buffers', 'Сетевые буферы', 'Буферы TCP и UDP, очереди входящих соединений'],
  ['conntrack', 'Conntrack', 'Лимит соединений и размер таблицы по объёму ОЗУ'],
  ['routing', 'Маршрутизация', 'IP forwarding, фильтрация маршрутов, ICMP и редиректы'],
  ['limits', 'Системные лимиты', 'Память, файловые дескрипторы и процессы'],
  ['kernel', 'Защита ядра', 'Ограничения доступа к ядру и защита файлов'],
  ['clock', 'Синхронизация времени', 'Включить NTP через системную службу'],
  ['logs', 'Журналы Xray', 'Ротация файлов по 50 МБ, до пяти архивов'],
  [
    'docker',
    'Служба Docker',
    'Автозапуск. При отсутствии daemon.json добавим live-restore и лимит логов 3 × 20 МБ',
  ],
  [
    'ufw',
    'Правила UFW',
    'Добавить клиентские порты, ограничить API адресом из настроек ноды. SSH и сторонние правила сохранятся',
  ],
  [
    'apparmor',
    'Ограничение user namespaces',
    'Только при поддержке AppArmor. Может повлиять на другие приложения',
  ],
]
const recommended = ['transport', 'buffers', 'conntrack', 'clock', 'logs']
const original = groups.slice(0, -1).map(([key]) => key)

function ports(value: string) {
  if (!value.trim()) return []
  const list = value.split(',').map(p => (/^\d+$/.test(p.trim()) ? Number(p) : 0))
  if (list.length > 32 || new Set(list).size !== list.length || list.some(p => p < 1 || p > 65535))
    throw Error('Укажите до 32 разных портов от 1 до 65535 через запятую.')
  return list
}

export function HostSettings({
  node,
  job,
  base,
  current,
  defaults,
  disabled,
  refresh,
}: {
  node: string
  job?: Job
  base: string
  current?: Website | null
  defaults: Settings
  disabled: boolean
  refresh: () => void
}) {
  const prior = job?.settings.host
  const { access, website } = job?.settings ?? {}
  const [action, setAction] = useState(access ? 'access' : website ? 'website' : 'host')
  const [address, setAddress] = useState(access?.panel_ip ?? '')
  const [port, setPort] = useState(access?.api_port?.toString() ?? '')
  const [site, setSite] = useState<Website>(() => {
    const saved = job?.stage === 'failed' && current ? current : (website ?? current)
    if (saved?.site) return saved
    return {
      site: saved?.site ?? true,
      transport: defaults.transport,
      email: defaults.email,
      domain: suggestDomain(base, node),
      cloudflare: !defaults.site || defaults.cloudflare,
      acme: defaults.acme ?? 'auto',
    }
  })
  const [token, setToken] = useState('')
  const [selected, select] = useState(prior?.groups ?? [])
  const [ipv6, setIPv6] = useState<HostProfile['ipv6']>(prior?.ipv6 ?? 'keep')
  const [ipv6Ports, setIPv6Ports] = useState(prior?.ipv6_ports ?? false)
  const [tcp, setTCP] = useState(prior?.tcp.join(', ') ?? '80, 443')
  const [udp, setUDP] = useState(prior?.udp.join(', ') ?? '')
  const [confirmed, confirm] = useState(false)
  const [edited, edit] = useState(false)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const ready =
    job?.operation === 'host_check' &&
    !job.settings.blocklist &&
    job.stage === 'ready' &&
    !edited &&
    Date.now() - Date.parse(job.finished_at!) < 600000
  function reset() {
    confirm(false)
    edit(true)
    fail('')
    setToken('')
  }
  function changeSite(fields: Partial<Website>) {
    reset()
    setSite({ ...site, ...fields })
  }
  function request() {
    if (action === 'access') {
      if (port && (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535))
        throw Error('Для API нужен порт от 1024 до 65535.')
      return { panel_ip: address.trim() || null, api_port: port ? Number(port) : null }
    }
    if (action === 'website') {
      if (!site.site) return { site: false }
      if (!site.domain.trim() || !site.email.trim())
        throw Error('Укажите домен и почту для сертификата.')
      if (!validDomain(site.domain.trim().toLowerCase())) throw Error('Проверьте домен сайта.')
      return { ...site, domain: site.domain.trim().toLowerCase(), email: site.email.trim() }
    }
    const network = selected.includes('ufw') || selected.includes('transport')
    return {
      groups: selected,
      ipv6,
      ipv6_ports: selected.includes('ufw') && ipv6 !== 'disable' && ipv6Ports,
      tcp: network ? ports(tcp) : [],
      udp: network ? ports(udp) : [],
    }
  }
  async function submit() {
    wait(true)
    fail('')
    try {
      const prefix = '/api/applications/' + node + '/host/'
      if (ready && confirmed) {
        await api(prefix + 'apply', {
          check_id: job.id,
          confirmed: true,
          token: token.trim() || undefined,
        })
        setToken('')
      } else {
        await api(prefix + 'check', request())
      }
      refresh()
    } catch (e) {
      fail((e as Error).message)
      wait(false)
    }
  }
  return (
    <details className="rn-host" open={!!(prior || access || website)}>
      <summary>
        <SlidersHorizontal />
        Настройка хоста
      </summary>
      <fieldset disabled={disabled || busy}>
        <label>
          Что изменить
          <select
            value={action}
            onChange={e => {
              reset()
              setAction(e.target.value)
            }}
          >
            <option value="host">Системный профиль</option>
            <option value="access">Доступ к API ноды</option>
            <option value="website">Сайт и сертификат</option>
          </select>
        </label>
        {action === 'access' && (
          <>
            <p>
              Пустые поля сохраняют текущие значения. Адрес нужен для правила UFW. Смена порта
              кратковременно прервёт работу ноды и пересоздаст контейнер с прежним образом и ключом.
            </p>
            <div className="rn-host-ports">
              <label>
                Новый IPv4 панели Remnawave
                <input
                  value={address}
                  placeholder="Сохранить текущий"
                  onChange={e => {
                    reset()
                    setAddress(e.target.value)
                  }}
                />
              </label>
              <label>
                Новый порт API
                <input
                  inputMode="numeric"
                  value={port}
                  placeholder="Сохранить текущий"
                  onChange={e => {
                    reset()
                    setPort(e.target.value)
                  }}
                />
              </label>
            </div>
            <small>После смены порта укажите его в панели Remnawave.</small>
          </>
        )}
        {action === 'website' && (
          <>
            <label>
              Режим сайта
              <select
                value={site.site ? site.transport : 'off'}
                onChange={e =>
                  changeSite({
                    site: e.target.value !== 'off',
                    transport: e.target.value === 'tls' ? 'tls' : 'reality',
                  })
                }
              >
                <option value="reality">С сайтом · Reality</option>
                <option value="tls">С сайтом · TLS</option>
                <option value="off">Без сайта</option>
              </select>
            </label>
            {site.site ? (
              <>
                {!current && (
                  <small>
                    В истории панели нет настроек сайта. Сверьте транспорт и домен с настройками ноды.
                  </small>
                )}
                <DomainField
                  base={base}
                  value={site.domain}
                  current={current?.domain}
                  manualDNS={!site.cloudflare}
                  change={domain => changeSite({ domain })}
                />
                <label>
                  Почта для сертификата
                  <input
                    type="email"
                    value={site.email}
                    onChange={e => changeSite({ email: e.target.value })}
                  />
                </label>
                <label>
                  Проверка домена
                  <select
                    value={site.cloudflare ? (site.acme === 'http-01' ? 'cf-http' : 'cf') : 'manual'}
                    onChange={e =>
                      changeSite({
                        cloudflare: e.target.value !== 'manual',
                        acme: e.target.value === 'cf' ? 'dns-01' : 'http-01',
                      })
                    }
                  >
                    <option value="cf">Cloudflare · DNS-01</option>
                    <option value="cf-http">Cloudflare · HTTP-01</option>
                    <option value="manual">Ручной DNS · HTTP-01</option>
                  </select>
                </label>
                <small>
                  Откроется 80/TCP. Подключение сертификатов может кратковременно перезапустить ноду.
                  Изменения DNS и выпуск сертификатов не откатываются.
                </small>
                {ready && site.cloudflare && (
                  <label>
                    Токен Cloudflare
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={token}
                      placeholder="По умолчанию из проекта"
                      onChange={e => {
                        confirm(false)
                        setToken(e.target.value)
                      }}
                    />
                    <small>Для DNS-01 токен сохранится на ноде для продления сертификата.</small>
                  </label>
                )}
              </>
            ) : (
              <p>
                Отключатся сайт Nginx и продление сертификата ноды. Файлы сайта, сертификаты и DNS
                останутся.
              </p>
            )}
          </>
        )}
        {action === 'host' && (
          <>
            <p>
              Профиль действует на весь сервер. Контейнер, ключ ноды, сайт и сертификаты сохранятся.
            </p>
            <div className="rn-options">
              {(
                [
                  ['Системный', []],
                  ['Оптимизированный', recommended],
                  ['Старый скрипт', original],
                ] as const
              ).map(([name, keys]) => (
                <button
                  key={name}
                  aria-pressed={
                    selected.length === keys.length &&
                    keys.every(k => selected.includes(k)) &&
                    ipv6 === 'keep'
                  }
                  onClick={() => {
                    reset()
                    select([...keys])
                    setIPv6('keep')
                    setIPv6Ports(false)
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <small>
              «Системный» оставляет текущие значения. Выберите профиль или отметьте нужные группы. IPv6
              и AppArmor меняются отдельно.
            </small>
            <div className="rn-host-list">
              {groups.map(([id, title, about]) => (
                <label key={id} className="rn-toggle">
                  <input
                    type="checkbox"
                    checked={selected.includes(id)}
                    onChange={e => {
                      reset()
                      select(e.target.checked ? [...selected, id] : selected.filter(k => k !== id))
                    }}
                  />
                  <span>
                    {title}
                    <small>{about}</small>
                  </span>
                </label>
              ))}
            </div>
            <label>
              IPv6 в ОС
              <select
                value={ipv6}
                onChange={e => {
                  reset()
                  setIPv6(e.target.value as HostProfile['ipv6'])
                }}
              >
                <option value="keep">Сохранить</option>
                <option value="enable">Включить</option>
                <option value="disable">Отключить</option>
              </select>
            </label>
            {ipv6 === 'disable' && (
              <small>
                При наличии глобального IPv6, маршрута по умолчанию или активных соединений проверка
                остановится.
              </small>
            )}
            {(selected.includes('ufw') || selected.includes('transport')) && (
              <>
                <div className="rn-host-ports">
                  <label>
                    Порты TCP
                    <input
                      value={tcp}
                      onChange={e => {
                        reset()
                        setTCP(e.target.value)
                      }}
                    />
                  </label>
                  <label>
                    Порты UDP
                    <input
                      placeholder="Нет"
                      value={udp}
                      onChange={e => {
                        reset()
                        setUDP(e.target.value)
                      }}
                    />
                  </label>
                </div>
                {selected.includes('ufw') && ipv6 !== 'disable' && (
                  <label className="rn-toggle">
                    <input
                      type="checkbox"
                      checked={ipv6Ports}
                      onChange={e => {
                        reset()
                        setIPv6Ports(e.target.checked)
                      }}
                    />
                    Разрешить эти порты также по IPv6
                  </label>
                )}
                <small>
                  {selected.includes('ufw')
                    ? 'UFW должен быть включён. Добавим разрешения для указанных портов. Удаление номера из списка не закрывает порт.'
                    : 'Только резервирование портов в ядре. Правила UFW не изменятся.'}
                </small>
              </>
            )}
          </>
        )}
        {ready && (
          <>
            <p>
              Проверено · SSH {job.progress.ssh_ports?.join(', ')}. Подтверждение действует 10 минут.
            </p>
            <label className="rn-toggle">
              <input type="checkbox" checked={confirmed} onChange={e => confirm(e.target.checked)} />
              {action === 'website'
                ? 'Настройки согласованы с панелью Remnawave. Подтверждаю изменение сайта.'
                : 'Применить выбранные настройки на всём сервере. Есть доступ к консоли хостинга.'}
            </label>
          </>
        )}
        <footer>
          <small>
            {action === 'website'
              ? 'Перед изменением сайта менеджер сохранит резервную копию на ноде.'
              : 'Перед изменением создадим копию. Без ответа панели в течение 45 секунд Helper начнёт откат.'}
          </small>
          <button
            className="primary"
            disabled={
              ready
                ? !confirmed
                : action === 'access'
                  ? !address.trim() && !port
                  : action === 'host' && !selected.length && ipv6 === 'keep'
            }
            onClick={submit}
          >
            {busy ? 'Отправляем…' : ready ? 'Применить без переустановки' : 'Проверить изменения'}
          </button>
        </footer>
      </fieldset>
      {disabled && <p>Дождитесь подключения Helper.</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
