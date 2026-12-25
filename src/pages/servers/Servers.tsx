import { useState, useSyncExternalStore } from 'react'
import { Search, Star, SlidersHorizontal } from 'lucide-react'
import {
  type Machine,
  type Group,
  type Filter,
  type Sort,
  type Status,
  filtered,
  statuses,
} from '../../entities/fleet/model'
import { Badge } from '../../entities/fleet/indicators'
import { Details } from './Details'
import { Sparks, useSparks } from './Sparks'

const narrow = matchMedia('(max-width: 850px)')
function subscribeWidth(notify: () => void) {
  narrow.addEventListener('change', notify)
  return () => narrow.removeEventListener('change', notify)
}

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
}: {
  nodes: Machine[]
  groups: Group[]
  selected: string
  select: (id: string) => void
  filter: Filter
  setFilter: (f: Filter) => void
  sort: Sort
  setSort: (s: Sort) => void
  action: (n: Machine, kind: 'edit' | 'delete' | 'pin' | 'token' | 'revoke' | 'tcp') => void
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
                aria-current={current.id === n.id ? 'true' : undefined}
                key={n.id}
                onClick={() => select(n.id)}
              >
                <span className="server-summary">
                  <span>
                    <b>
                      <span title={n.name}>{n.name}</span>
                      {n.pinned && <Star size={15} fill="currentColor" />}
                    </b>
                    <small>{n.ip || n.provider || n.group_name || 'Без группы'}</small>
                  </span>
                  <Badge status={n.status} />
                </span>
                <Sparks node={n} series={sparks.data?.[n.id]} failed={sparks.failed} />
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
