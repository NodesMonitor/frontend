import { type FormEvent, useState, useSyncExternalStore } from 'react'
import {
  ArrowRight,
  Copy,
  Check,
  Server,
  Search,
  Star,
  Pencil,
  Trash2,
  Folder,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react'
import {
  type Machine,
  type Group,
  type Enrollment,
  type Filter,
  type Sort,
  type Status,
  filtered,
  statuses,
} from './model'
import { Dialog, CopyValue, Badge } from './ui'
import { Details } from './Details'
import { Sparks, useSparks } from './Sparks'
import { Updates } from './Updates'

const narrow = matchMedia('(max-width: 850px)')
function subscribeWidth(notify: () => void) {
  narrow.addEventListener('change', notify)
  return () => narrow.removeEventListener('change', notify)
}

export type Modal =
  | { kind: 'new' | 'edit' | 'delete'; node?: Machine }
  | { kind: 'group' | 'removeGroup'; group?: Group }
  | { kind: 'token'; enrollment: Enrollment }

export function Editor({
  modal,
  groups,
  close,
  save,
  error,
  busy,
}: {
  modal: Modal
  groups: Group[]
  close: () => void
  save: (url: string, data: object) => void
  error: string
  busy: boolean
}) {
  const n = 'node' in modal ? modal.node : undefined
  const [copied, markCopied] = useState(false)
  const [copyError, markError] = useState(false)
  const g = 'group' in modal ? modal.group : undefined
  const kind = modal.kind
  const group = kind === 'group' || kind === 'removeGroup'
  const deleting = kind === 'delete' || kind === 'removeGroup'
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    const id = group ? g?.id : n?.id
    save(
      '/api/' +
        (group ? 'groups' : 'nodes') +
        (id ? '/' + id + (deleting ? '/delete' : '/edit') : ''),
      deleting || group ? data : { ...data, ip: String(data.ip).trim() || null },
    )
  }
  if (modal.kind === 'token') {
    const en = modal.enrollment
    return (
      <Dialog close={close}>
        <h2 id="modal-heading">Подключение сервера</h2>
        <p className="enroll-target">
          <Server size={20} />
          {en.name || en.endpoint}
        </p>
        {en.command ? (
          <>
            <p>
              Вставьте команду в Bash по SSH на этом сервере. Она установит Docker при
              необходимости, запустит Agent и Helper и привяжет сервер к панели.
            </p>
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(en.command!)
                  markCopied(true)
                  markError(false)
                } catch {
                  markError(true)
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? 'Команда скопирована' : 'Скопировать команду'}
            </button>
            {copyError && (
              <p role="alert">
                Браузер запретил копирование. Разрешите доступ к буферу обмена или используйте
                скрытый ввод ниже.
              </p>
            )}
            <p>
              В команде одноразовый токен до {new Date(en.token_expires).toLocaleTimeString('ru')}.
              Не пересылайте её. Если терминал записывается, выберите скрытый ввод.
            </p>
            <details className="enroll-manual">
              <summary>Установка со скрытым вводом токена</summary>
              <p>Выполните команду и вставьте токен по запросу.</p>
              <CopyValue value={en.manual_command!} />
              <CopyValue value={en.token} secret />
            </details>
          </>
        ) : (
          <>
            <p>
              На панели ещё нет установочного комплекта. В каталоге доверенного комплекта Agent
              выполните команду и введите токен до{' '}
              {new Date(en.token_expires).toLocaleTimeString('ru')}.
            </p>
            <CopyValue value={'sudo bash install.sh ' + en.endpoint} />
            <CopyValue value={en.token} secret />
          </>
        )}
        <button className={en.command ? 'enroll-open' : 'primary'} onClick={close}>
          К серверу
          <ArrowRight />
        </button>
      </Dialog>
    )
  }
  return (
    <Dialog close={close}>
      <h2 id="modal-heading">
        {group
          ? deleting
            ? 'Удалить группу?'
            : g
              ? 'Изменить группу'
              : 'Новая группа'
          : deleting
            ? 'Удалить сервер?'
            : n
              ? 'Изменить сервер'
              : 'Новый сервер'}
      </h2>
      <form onSubmit={submit}>
        {deleting ? (
          <p>
            {group
              ? 'Группа «' + g?.name + '» будет удалена. Серверы останутся в проекте без группы.'
              : '«' +
                n?.name +
                '» исчезнет из проекта. Ключ и токен будут отозваны. Agent и Helper останутся на хосте, измерения сохранятся в базе.'}
          </p>
        ) : (
          <label>
            Название
            <input
              name="name"
              required
              maxLength={group ? 100 : 80}
              defaultValue={n?.name || g?.name}
              placeholder={group ? 'Например, Европа' : 'Например, Berlin-01'}
            />
          </label>
        )}
        {!deleting && !group && (
          <>
            <label>
              IP-адрес
              <input
                name="ip"
                defaultValue={n?.ip || ''}
                placeholder="IPv4 или IPv6"
                maxLength={45}
              />
            </label>
            <div className="pair">
              <label>
                Группа
                <input
                  list="group-list"
                  name="group_name"
                  maxLength={100}
                  defaultValue={n?.group_name}
                  placeholder="Выбрать или создать"
                />
              </label>
              <datalist id="group-list">
                {groups.map((g) => (
                  <option key={g.id} value={g.name} />
                ))}
              </datalist>
              <label>
                Страна
                <input name="country" maxLength={100} defaultValue={n?.country} />
              </label>
            </div>
            <label>
              Провайдер
              <input name="provider" maxLength={100} defaultValue={n?.provider} />
            </label>
            <label>
              Цель TCP · необязательно
              <input
                name="tcp_target"
                maxLength={260}
                defaultValue={n?.tcp_target}
                placeholder="IP:порт или [IPv6]:порт"
              />
            </label>
            <small>
              Только публичный IP и порт из списка разрешённых администратором целей. Оставьте поле
              пустым, чтобы отключить проверку.
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className={'primary ' + (deleting ? 'destructive' : '')} disabled={busy}>
          {deleting
            ? 'Удалить'
            : g || n
              ? 'Сохранить'
              : group
                ? 'Создать группу'
                : 'Создать сервер'}
          {!deleting && <ArrowRight />}
        </button>
      </form>
    </Dialog>
  )
}

type FleetProps = { nodes: Machine[]; groups: Group[]; open: (id: string) => void }
export function Servers({
  nodes,
  groups,
  selected,
  select,
  filter,
  setFilter,
  action,
  sort,
  setSort,
}: Omit<FleetProps, 'open'> & {
  selected: string
  select: (id: string) => void
  filter: Filter
  setFilter: (f: Filter) => void
  sort: Sort
  setSort: (s: Sort) => void
  action: (n: Machine, kind: 'edit' | 'delete' | 'pin' | 'token' | 'revoke') => void
}) {
  const [show, setShow] = useState<boolean>()
  const visible = filtered(nodes, filter, sort)
  const current = visible.find((n) => n.id === selected) || visible[0]
  const isMobile = useSyncExternalStore(subscribeWidth, () => narrow.matches)
  const sparks = useSparks(!!current && (!isMobile || !selected))
  const count =
    Number(filter.group !== undefined) +
    Number(!!filter.country) +
    Number(!!filter.status) +
    Number(!!filter.pinned)
  const expanded = show ?? count > 0
  const change = (patch: Filter) => {
    setFilter({ ...filter, ...patch })
    select('')
  }
  const countries = [...new Set(nodes.map((n) => n.country).filter(Boolean))].sort()
  return (
    <div className={'servers ' + (selected && current ? 'selected' : '')}>
      <div className="filters">
        <div className="search">
          <Search />
          <input
            placeholder="Имя или IP-адрес"
            aria-label="Поиск серверов"
            value={filter.query || ''}
            onChange={(e) => change({ query: e.target.value })}
          />
        </div>
        <button
          aria-expanded={expanded}
          className={count || expanded ? 'secondary' : 'outline'}
          onClick={() => setShow(!expanded)}
        >
          <SlidersHorizontal />
          Фильтры {count || ''}
        </button>
        <select
          aria-label="Сортировка"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          <option value="recent">Сначала новые</option>
          <option value="name">По названию</option>
          <option value="status">Сначала проблемы</option>
          <option value="cpu">По загрузке CPU</option>
          <option value="ram">По памяти RAM</option>
        </select>
        {(count > 0 || filter.query) && (
          <button
            className="link"
            onClick={() => {
              setFilter({})
              select('')
            }}
          >
            Сбросить
          </button>
        )}
      </div>
      {expanded && (
        <div className="filters subfilters">
          <select
            aria-label="Группа"
            value={filter.group === undefined ? 'all' : 'g' + filter.group}
            onChange={(e) =>
              change({ group: e.target.value === 'all' ? undefined : e.target.value.slice(1) })
            }
          >
            <option value="all">Все группы</option>
            <option value="g">Без группы</option>
            {groups.map((g) => (
              <option value={'g' + g.name} key={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Страна"
            value={filter.country || ''}
            onChange={(e) => change({ country: e.target.value })}
          >
            <option value="">Все страны</option>
            {countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Статус"
            value={filter.status || ''}
            onChange={(e) => change({ status: (e.target.value as Status) || undefined })}
          >
            <option value="">Все статусы</option>
            {Object.entries(statuses).map(([v, label]) => (
              <option value={v} key={v}>
                {label}
              </option>
            ))}
          </select>
          <button
            aria-pressed={!!filter.pinned}
            className={filter.pinned ? 'secondary' : 'outline'}
            onClick={() => change({ pinned: !filter.pinned })}
          >
            <Star />
            Закреплённые
          </button>
        </div>
      )}
      {current ? (
        <div className="workspace">
          <aside
            onKeyDown={(e) => {
              if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
              const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
              const i = buttons.indexOf(e.target as HTMLButtonElement)
              e.preventDefault()
              const next =
                buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]
              next.focus()
              next.click()
            }}
          >
            {visible.map((n) => (
              <button
                className={'row ' + (current.id === n.id ? 'active' : '')}
                key={n.id}
                onClick={() => select(n.id)}
              >
                <span>
                  <b>
                    {n.name} {n.pinned && <Star size={15} fill="currentColor" />}
                  </b>
                  <small>{n.ip || n.provider || n.group_name || 'Без группы'}</small>
                  <Badge status={n.status} />
                  <Sparks node={n} series={sparks.data?.[n.id]} failed={sparks.failed} />
                </span>
                <ChevronRight />
              </button>
            ))}
          </aside>
          {(!isMobile || selected) && (
            <Details
              key={current.id}
              node={current}
              back={() => select('')}
              action={(kind) => action(current, kind)}
            />
          )}
        </div>
      ) : (
        <section className="surface empty">Нет серверов по выбранным условиям</section>
      )}
    </div>
  )
}

export function Groups({
  nodes,
  groups,
  edit,
  show,
}: {
  nodes: Machine[]
  groups: Group[]
  edit: (modal: Modal) => void
  show: (group: string) => void
}) {
  const ungrouped = nodes.some((n) => !n.group_name)
  return (
    <div className="group-grid">
      {!groups.length && !ungrouped && (
        <div className="surface empty">Создайте первую группу, чтобы объединить серверы.</div>
      )}
      {[...groups, ...(ungrouped ? [{ id: '', name: '' }] : [])].map((g) => {
        const members = nodes.filter((n) => n.group_name === g.name)
        return (
          <section className="surface group-card" key={g.id}>
            <div className="heading">
              <span className="glyph">
                <Folder />
              </span>
              {g.id && (
                <div className="tools">
                  <button
                    className="icon"
                    aria-label="Изменить группу"
                    onClick={() => edit({ kind: 'group', group: g })}
                  >
                    <Pencil />
                  </button>
                  <button
                    className="icon danger"
                    aria-label="Удалить группу"
                    onClick={() => edit({ kind: 'removeGroup', group: g })}
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            </div>
            <h3>{g.name || 'Без группы'}</h3>
            <button className="group-jump" disabled={!members.length} onClick={() => show(g.name)}>
              Серверов {members.length} · Online{' '}
              {members.filter((n) => n.status === 'online').length}
              <ChevronRight />
            </button>
          </section>
        )
      })}
    </div>
  )
}

export function Agents({ nodes, open }: Pick<FleetProps, 'nodes' | 'open'>) {
  return (
    <Updates
      nodes={nodes}
      renderNode={(n) => (
        <button className="agent" key={n.id} onClick={() => open(n.id)}>
          <span>
            <Server />
            {n.name}
          </span>
          <Badge status={n.status} />
          <span>Agent {n.sample?.agent_version || '—'}</span>
          <span>Helper {n.sample?.helper_version || '—'}</span>
          <small>
            {n.received_at ? new Date(n.received_at).toLocaleString('ru') : 'Нет сигналов'}
          </small>
          <ChevronRight />
        </button>
      )}
    />
  )
}
