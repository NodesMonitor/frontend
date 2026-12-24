import { useEffect, useState, type ReactNode } from 'react'
import {
  ChevronRight,
  Ellipsis,
  Layers,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Server,
} from 'lucide-react'
import { api } from '../shared/api/client'
import {
  periods,
  type Enrollment,
  type User,
  type Period,
  type Machine,
  type Filter,
  type Sort,
} from '../entities/fleet/model'
import { useFleet } from '../entities/fleet/useFleet'
import { useSeries } from '../shared/hooks/useSeries'
import { Overview } from '../pages/overview/Overview'
import { Incidents } from '../pages/incidents/Incidents'
import { Availability } from '../pages/availability/Availability'
import { Notifications } from '../pages/notifications/Notifications'
import { Editor, type Modal } from '../features/management/Editor'
import { Servers } from '../pages/servers/Servers'
import { Agents } from '../pages/agents/Agents'
import { Groups } from '../pages/groups/Groups'
import { Dialog } from '../shared/ui'

import { pages, type Page, primary, route, all } from './navigation'
import { Commands } from './Commands'

export function Dashboard({
  user,
  logout,
  theme,
  brand,
}: {
  user: User
  logout: () => void
  theme: ReactNode
  brand: ReactNode
}) {
  const { nodes, groups, connection, error, refresh, loaded } = useFleet()
  const { data: active } = useSeries<{ total: number }>(
    '/api/incidents/active-count',
    undefined,
    10000,
  )
  const [{ page, id }, setRoute] = useState(route)
  const [filter, setFilter] = useState<Filter>({})
  const [compact, collapse] = useState(localStorage.getItem('compact') === 'true')
  const [period, setPeriod] = useState<Period>(() => {
    const p = localStorage.getItem('period')
    return Object.hasOwn(periods, p || '') ? (p as Period) : '1h'
  })
  const [sort, setSort] = useState<Sort>((localStorage.getItem('sort') || 'recent') as Sort)
  const [modal, edit] = useState<Modal>()
  const [commands, search] = useState(false)
  const [more, setMore] = useState(false)
  const [issue, message] = useState('')
  const [busy, working] = useState(false)
  useEffect(() => {
    localStorage.setItem('compact', String(compact))
    localStorage.setItem('period', period)
    localStorage.setItem('sort', sort)
  }, [compact, period, sort])
  useEffect(() => {
    const sync = () => {
      setRoute(route())
      setMore(false)
      search(false)
      edit(undefined)
      message('')
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') {
        e.preventDefault()
        if (!document.querySelector('dialog[open]')) search(true)
      }
    }
    window.addEventListener('keydown', keys)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  useEffect(() => {
    document.title = pages[page][0] + ' · NodeMonitor'
  }, [page])
  function go(p: Page, node = '') {
    search(false)
    setMore(false)
    message('')
    location.hash = p + (node ? '/' + node : '')
  }
  function browse(f: Filter = {}, node = '') {
    setFilter(f)
    go('servers', node)
  }
  function open(node: string) {
    browse({}, node)
  }
  function show(m: Modal) {
    message('')
    edit(m)
  }
  function close() {
    if (busy) return
    if (modal?.kind === 'token') open(modal.enrollment.id)
    message('')
    edit(undefined)
  }
  async function save(url: string, data: object) {
    if (busy) return
    message('')
    working(true)
    try {
      const result = await api<Enrollment>(url, data)
      if (result.token) edit({ kind: 'token', enrollment: result })
      else {
        if (modal?.kind === 'delete') browse()
        if (modal?.kind === 'edit' && modal.node) open(modal.node.id)
        edit(undefined)
      }
      await refresh()
    } catch (err) {
      message((err as Error).message)
    } finally {
      working(false)
    }
  }
  async function signout() {
    try {
      await api('/api/logout', {})
      location.hash = ''
      logout()
    } catch {
      message('Не удалось выйти. Повторите попытку.')
    }
  }
  function pin(n: Machine) {
    save('/api/nodes/' + n.id + '/pin', { pinned: !n.pinned })
  }
  function nav(p: Page) {
    const [label, Icon] = pages[p]
    return (
      <button
        className={'nav-item ' + (page === p ? 'current' : '')}
        key={p}
        title={label}
        aria-label={label}
        aria-current={page === p ? 'page' : undefined}
        onClick={() => (p === 'servers' ? browse() : go(p))}
      >
        <Icon />
        <span>{label}</span>
        {p === 'servers' && loaded && <small>{nodes.length}</small>}
        {p === 'incidents' && (
          <span className="active-count" role="status" aria-live="polite">
            {active?.total ? <b title="Активные инциденты">{active.total}</b> : null}
          </span>
        )}
      </button>
    )
  }
  const group = page === 'groups'
  const add = (
    <button className="primary add" onClick={() => show({ kind: group ? 'group' : 'new' })}>
      <Plus />
      {group ? 'Создать группу' : 'Добавить сервер'}
    </button>
  )
  const link =
    connection === 'ready'
      ? 'Подключено'
      : connection === 'loading'
        ? 'Подключение…'
        : 'Переподключение…'
  return (
    <div className={'shell ' + (compact ? 'compact' : '')}>
      <nav className="rail" aria-label="Разделы">
        {brand}
        <div className="menu">{primary.map(nav)}</div>
        <div className="rail-end">
          {nav('settings')}
          <button
            className="nav-item"
            title={compact ? 'Развернуть меню' : 'Свернуть меню'}
            aria-label={compact ? 'Развернуть меню' : 'Свернуть меню'}
            onClick={() => collapse(!compact)}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
            <span>Свернуть меню</span>
          </button>
        </div>
      </nav>
      <div className="stage">
        <header className="bar">
          <div className="scope">
            <Layers />
            <small>Проект</small>
            <ChevronRight />
            {user.project}
          </div>
          <div className="mobile-logo">{brand}</div>
          <button className="quick" aria-label="Быстрый переход" onClick={() => search(true)}>
            <Search />
            <span>Поиск и команды</span>
            <kbd>Ctrl K</kbd>
          </button>
          {page !== 'settings' && theme}
          <button
            className="avatar"
            title={user.login}
            aria-label="Профиль"
            onClick={() => go('profile')}
          >
            {user.login[0].toUpperCase()}
          </button>
        </header>
        <main className="content">
          <div className="heading page-title">
            <div>
              <h1>{pages[page][0]}</h1>
              <small className={'connection ' + connection}>
                <i />
                {link}
              </small>
            </div>
            {['overview', 'servers', 'groups', 'agents'].includes(page) && add}
          </div>
          {error && (
            <p role="alert">
              {error}
              <button onClick={refresh}>Повторить</button>
            </p>
          )}
          {issue && !modal && <p role="alert">{issue}</p>}
          {page === 'settings' ? (
            <section className="surface preferences">
              <h2>Интерфейс</h2>
              <div>Светлая или тёмная тема{theme}</div>
              <div>
                Свёрнутое меню на компьютере
                <input
                  aria-label="Свёрнутое меню"
                  type="checkbox"
                  checked={compact}
                  onChange={(e) => collapse(e.target.checked)}
                />
              </div>
              <div>
                Период на обзоре
                <select
                  aria-label="Период"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as Period)}
                >
                  {Object.entries(periods).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <small>Настройки хранятся в этом браузере.</small>
            </section>
          ) : page === 'profile' ? (
            <section className="surface preferences">
              <h2>Учётная запись</h2>
              <div>
                Логин<b>{user.login}</b>
              </div>
              <div>
                Проект<b>{user.project}</b>
              </div>
              <button className="secondary" onClick={signout}>
                <LogOut />
                Выйти
              </button>
            </section>
          ) : page === 'notifications' ? (
            <Notifications />
          ) : !loaded ? (
            !error && <p>Загружаем серверы…</p>
          ) : group ? (
            <Groups nodes={nodes} groups={groups} edit={show} show={(group) => browse({ group })} />
          ) : !nodes.length ? (
            <section className="surface empty start">
              <Server />
              <h2>Подключите первый сервер</h2>
              <p>Добавьте сервер, чтобы увидеть его ресурсы и состояние связи.</p>
            </section>
          ) : page === 'availability' ? (
            <Availability
              nodes={nodes}
              open={open}
              configure={(node) =>
                show({ kind: 'tcp', node: node || nodes[0], nodes: node ? undefined : nodes })
              }
            />
          ) : page === 'incidents' ? (
            <Incidents open={open} />
          ) : page === 'overview' ? (
            <>
              <Overview
                nodes={nodes}
                groups={groups}
                browse={browse}
                pin={pin}
                period={period}
                setPeriod={setPeriod}
              />
              <Incidents open={open} overview />
            </>
          ) : page === 'agents' ? (
            <Agents nodes={nodes} open={open} />
          ) : (
            <Servers
              nodes={nodes}
              groups={groups}
              selected={id}
              select={(id) => go('servers', id)}
              filter={filter}
              setFilter={setFilter}
              sort={sort}
              setSort={setSort}
              action={(node, kind) => {
                if (kind === 'edit' || kind === 'delete' || kind === 'tcp') show({ node, kind })
                else if (kind === 'pin') pin(node)
                else
                  save(
                    '/api/nodes/' +
                      node.id +
                      '/' +
                      (kind === 'revoke' ? 'revoke?token_only=true' : kind),
                    {},
                  )
              }}
            />
          )}
        </main>
      </div>
      <nav className="bottom" aria-label="Разделы телефона">
        {primary.slice(0, 3).map(nav)}
        <button
          className={'nav-item ' + (!primary.slice(0, 3).includes(page) ? 'current' : '')}
          onClick={() => setMore(true)}
        >
          <Ellipsis />
          Ещё
        </button>
      </nav>
      {more && (
        <Dialog close={() => setMore(false)}>
          <h2 id="modal-heading">Ещё</h2>
          <div className="menu">{all.slice(3).map(nav)}</div>
        </Dialog>
      )}
      {commands && (
        <Commands
          nodes={nodes}
          close={() => search(false)}
          run={(p, id) => {
            search(false)
            if (p === 'add') show({ kind: 'new' })
            else if (p === 'servers') browse({}, id)
            else go(p)
          }}
        />
      )}
      {modal && (
        <Editor
          key={modal.kind}
          modal={modal}
          groups={groups}
          close={close}
          save={save}
          busy={busy}
          error={issue}
        />
      )}
    </div>
  )
}
