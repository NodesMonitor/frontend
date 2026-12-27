import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { api } from '../../shared/api/client'
import type { HostProfile, Job } from './model'

const groups = [
  ['transport', 'TCP и очереди', 'BBR или CUBIC, fq или fq_codel, таймауты и резерв портов'],
  ['buffers', 'Сетевые буферы', 'Буферы TCP и UDP, очереди входящих соединений'],
  ['conntrack', 'Conntrack', 'Лимит соединений и размер таблицы по объёму ОЗУ'],
  ['routing', 'Маршрутизация', 'IP forwarding, фильтрация маршрутов, ICMP и редиректы'],
  ['limits', 'Системные лимиты', 'Память, файловые дескрипторы и процессы'],
  ['kernel', 'Защита ядра', 'Ограничения доступа к ядру и защита файлов'],
  ['clock', 'Синхронизация времени', 'Включить NTP через системную службу'],
  ['logs', 'Журналы Xray', 'Ротация файлов по 50 МБ, до пяти архивов'],
  ['docker', 'Служба Docker', 'Автозапуск. При отсутствии daemon.json добавим live-restore и лимит логов 3 × 20 МБ'],
  ['ufw', 'Правила UFW', 'Добавить клиентские порты, ограничить API адресом из настроек ноды. SSH и сторонние правила сохранятся'],
  ['apparmor', 'Ограничение user namespaces', 'Только при поддержке AppArmor. Может повлиять на другие приложения'],
]
const recommended = ['transport', 'buffers', 'conntrack', 'clock', 'logs']
const original = groups.slice(0, -1).map(([key]) => key)

function ports(value: string) {
  if (!value.trim()) return []
  const list = value.split(',').map(p => /^\d+$/.test(p.trim()) ? Number(p) : 0)
  if (list.length > 32 || new Set(list).size !== list.length || list.some(p => p < 1 || p > 65535))
    throw Error('Укажите до 32 разных портов от 1 до 65535 через запятую.')
  return list
}

export function HostSettings({ node, job, disabled, refresh }: {
  node: string
  job?: Job
  disabled: boolean
  refresh: () => void
}) {
  const prior = job?.settings.host
  const [selected, select] = useState(prior?.groups ?? [])
  const [ipv6, setIPv6] = useState<HostProfile['ipv6']>(prior?.ipv6 ?? 'keep')
  const [ipv6Ports, setIPv6Ports] = useState(prior?.ipv6_ports ?? false)
  const [tcp, setTCP] = useState(prior?.tcp.join(', ') ?? '80, 443')
  const [udp, setUDP] = useState(prior?.udp.join(', ') ?? '')
  const [confirmed, confirm] = useState(false)
  const [edited, edit] = useState(false)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const ready = job?.operation === 'host_check' && job.stage === 'ready' && !edited &&
    Date.now() - Date.parse(job.finished_at!) < 600000
  function reset() {
    confirm(false)
    edit(true)
    fail('')
  }
  async function submit() {
    wait(true)
    fail('')
    try {
      const prefix = '/api/applications/' + node + '/host/'
      if (ready && confirmed) {
        await api(prefix + 'apply', { check_id: job.id, confirmed: true })
      } else {
        const network = selected.includes('ufw') || selected.includes('transport')
        await api(prefix + 'check', {
          groups: selected, ipv6, ipv6_ports: selected.includes('ufw') && ipv6 !== 'disable' && ipv6Ports,
          tcp: network ? ports(tcp) : [], udp: network ? ports(udp) : [],
        })
      }
      refresh()
    } catch (e) {
      fail((e as Error).message)
      wait(false)
    }
  }
  return (
    <details className="rn-host" open={!!prior}>
      <summary><SlidersHorizontal />Настройка хоста</summary>
      <p>Профиль действует на весь сервер. Контейнер, ключ ноды, сайт и сертификаты сохранятся.</p>
      <fieldset disabled={disabled || busy}>
        <div className="rn-options">
          {([['Системный', []], ['Оптимизированный', recommended], ['Старый скрипт', original]] as const)
            .map(([name, keys]) => (
              <button key={name}
                aria-pressed={selected.length === keys.length && keys.every(k => selected.includes(k)) && ipv6 === 'keep'}
                onClick={() => { reset(); select([...keys]); setIPv6('keep'); setIPv6Ports(false) }}>
                {name}
              </button>
            ))}
        </div>
        <small>«Системный» оставляет текущие значения. Выберите профиль или отметьте нужные группы. IPv6 и AppArmor меняются отдельно.</small>
        <div className="rn-host-list">
          {groups.map(([id, title, about]) => (
            <label key={id} className="rn-toggle">
              <input type="checkbox" checked={selected.includes(id)}
                onChange={e => { reset(); select(e.target.checked ? [...selected, id] : selected.filter(k => k !== id)) }} />
              <span>{title}<small>{about}</small></span>
            </label>
          ))}
        </div>
        <label>IPv6 в ОС
          <select value={ipv6} onChange={e => { reset(); setIPv6(e.target.value as HostProfile['ipv6']) }}>
            <option value="keep">Сохранить</option>
            <option value="enable">Включить</option>
            <option value="disable">Отключить</option>
          </select>
        </label>
        {ipv6 === 'disable' && <small>При наличии глобального IPv6, маршрута по умолчанию или активных соединений проверка остановится.</small>}
        {(selected.includes('ufw') || selected.includes('transport')) && <>
          <div className="rn-host-ports">
            <label>Порты TCP<input value={tcp} onChange={e => { reset(); setTCP(e.target.value) }} /></label>
            <label>Порты UDP<input placeholder="Нет" value={udp} onChange={e => { reset(); setUDP(e.target.value) }} /></label>
          </div>
          {selected.includes('ufw') && ipv6 !== 'disable' && (
            <label className="rn-toggle">
              <input type="checkbox" checked={ipv6Ports} onChange={e => { reset(); setIPv6Ports(e.target.checked) }} />
              Разрешить эти порты также по IPv6
            </label>
          )}
          <small>{selected.includes('ufw') ? 'UFW должен быть включён. Добавим разрешения для указанных портов. Удаление номера из списка не закрывает порт.' : 'Только резервирование портов в ядре. Правила UFW не изменятся.'}</small>
        </>}
        {ready && <>
          <p>Проверено · SSH {job.progress.ssh_ports?.join(', ')}. Подтверждение действует 10 минут.</p>
          <label className="rn-toggle">
            <input type="checkbox" checked={confirmed} onChange={e => confirm(e.target.checked)} />
            Применить выбранные настройки на всём сервере. Есть доступ к консоли хостинга.
          </label>
        </>}
        <footer>
          <small>Перед изменением создадим копию. Без ответа панели в течение 45 секунд Helper начнёт откат.</small>
          <button className="primary" disabled={ready ? !confirmed : !selected.length && ipv6 === 'keep'} onClick={submit}>
            {busy ? 'Отправляем…' : ready ? 'Применить без переустановки' : 'Проверить изменения'}
          </button>
        </footer>
      </fieldset>
      {disabled && <p>Дождитесь подключения Helper.</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
