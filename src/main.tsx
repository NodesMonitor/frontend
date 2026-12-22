import { useState, useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Cpu,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MemoryStick,
  Moon,
  Plus,
  Search,
  Server,
  Sun,
  X,
} from 'lucide-react'
import {
  api,
  statuses,
  percent,
  uptime,
  type User,
  type NodeInfo,
  type Enrollment,
  type Snapshot,
} from './model'
import '@fontsource-variable/manrope'
import './style.css'

function Brand() {
  return (
    <div className="brand">
      <span>
        <Activity size={25} strokeWidth={2.6} />
      </span>
      NodeMonitor
    </div>
  )
}

function Theme() {
  const [dark, setDark] = useState(localStorage.getItem('theme') === 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  return (
    <button
      className="icon"
      aria-label={dark ? 'Светлая тема' : 'Тёмная тема'}
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}

function Landscape() {
  return (
    <svg className="landscape" viewBox="0 0 640 460" fill="none" aria-hidden="true">
      <g stroke="currentColor">
        {[80, 128, 176, 224].map((r) => (
          <circle key={r} cx="320" cy="248" r={r} opacity=".15" strokeDasharray="3 6" />
        ))}
        {[0, 1, 2]
          .map((n) => (
            <g key={n} transform={'translate(0 ' + (n * 46 - 32) + ')'}>
              <path
                d="M215 210v32q0 7 9 11l85 40q11 6 22 0l85-40q9-4 9-11v-32"
                fill="#7960CD"
                stroke="#EDE5FF"
                strokeWidth="2"
              />
              <path
                d="M224 200l85-40q11-6 22 0l85 40q17 9 0 18l-85 40q-11 6-22 0l-85-40q-17-9 0-18Z"
                fill="#F2ECFF"
                stroke="#FCFAFF"
                strokeWidth="2"
              />
              <path d="M238 237l45 21" stroke="#C1ACFF" strokeWidth="5" strokeLinecap="round" />
              <circle cx="399" cy="239" r="4" fill="#9EFDDD" stroke="none" />
            </g>
          ))
          .reverse()}
        <path
          d="M262 178h28l13-16 19 39 15-29 8 6h32"
          stroke="#7353CF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {Array.from({ length: 26 }, (_, i) => (
          <path
            key={i}
            d={`M-50 ${290 + i * 6} Q140 ${240 + i * 9},295 ${380 + i * 4} T710 ${246 + i * 8}`}
            opacity=".3"
          />
        ))}
      </g>
      {[
        [170, 125],
        [460, 105],
        [510, 265],
        [117, 281],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="5" fill="#FBF8FF" />
      ))}
    </svg>
  )
}

function Login({ done }: { done: (u: User) => void }) {
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      done(await api<User>('/api/login', Object.fromEntries(new FormData(e.currentTarget))))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login">
      <section className="art">
        <Brand />
        <Landscape />
        <div>
          <h2>Серверы под контролем</h2>
          <p>Ресурсы и состояние подключения в одной панели</p>
        </div>
      </section>
      <section className="entry">
        <div className="corner">
          <Brand />
          <Theme />
        </div>
        <form onSubmit={submit}>
          <h1>Вход в панель</h1>
          <p>Введите данные учётной записи NodeMonitor</p>
          <label>
            Логин
            <input name="login" autoComplete="username" required placeholder="Логин" />
          </label>
          <label>
            Пароль
            <div className="password">
              <input
                name="password"
                autoComplete="current-password"
                required
                placeholder="Пароль"
                type={reveal ? 'text' : 'password'}
              />
              <button
                type="button"
                className="icon"
                aria-label={reveal ? 'Скрыть пароль' : 'Показать пароль'}
                onClick={() => setReveal(!reveal)}
              >
                {reveal ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? 'Входим…' : 'Войти'}
            <ArrowRight />
          </button>
        </form>
      </section>
    </main>
  )
}

function Dialog({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="modal-heading">
      <button className="icon close" aria-label="Закрыть" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  )
}

function CopyValue({ value, secret = false }: { value: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="copy">
      <input
        aria-label={secret ? 'Токен' : 'Команда'}
        type={secret ? 'password' : 'text'}
        readOnly
        value={value}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="icon"
        aria-label="Копировать"
        onClick={async () => {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? <Check /> : <Copy />}
      </button>
    </div>
  )
}

function Metric({
  icon,
  label,
  value,
  note,
  progress,
}: {
  icon: ReactNode
  label: string
  value: string
  note?: string
  progress?: number
}) {
  return (
    <article>
      <div>
        {icon}
        {label}
      </div>
      <strong>{value}</strong>
      {progress != null && <progress max={100} value={progress} />}
      {note && <small>{note}</small>}
    </article>
  )
}

function Details({
  node,
  back,
  action,
}: {
  node: NodeInfo
  back: () => void
  action: (path: string) => void
}) {
  const [data, setData] = useState<Snapshot>()
  const [retrying, setRetry] = useState(false)
  useEffect(() => {
    let closed = false,
      socket: WebSocket,
      timer: number
    function open() {
      socket = new WebSocket('wss://' + location.host + '/ws/' + node.id)
      socket.onmessage = (e) => {
        setData(JSON.parse(e.data))
        setRetry(false)
      }
      socket.onclose = () => {
        if (closed) return
        setRetry(true)
        api('/api/me').catch(() => {})
        timer = window.setTimeout(open, 4000)
      }
    }
    open()
    return () => {
      closed = true
      clearTimeout(timer)
      socket.close()
    }
  }, [node.id])
  const s = data?.sample
  const ram =
    s?.ram_total_bytes != null && s.ram_total_bytes > 0 && s.ram_used_bytes != null
      ? (s.ram_used_bytes / s.ram_total_bytes) * 100
      : undefined
  const gib = (n: number) => (n / 2 ** 30).toLocaleString('ru', { maximumFractionDigits: 2 })
  const status = retrying ? 'unknown' : data?.status
  return (
    <section className="details">
      <button className="back" onClick={back}>
        <ArrowLeft />К списку
      </button>
      <div className="heading">
        <div>
          <h2>{node.name}</h2>
          <p>
            {[node.group_name, node.country, node.provider].filter(Boolean).join(' · ') ||
              'Без группы'}
          </p>
        </div>
        {status && <span className={'badge ' + status}>{statuses[status]}</span>}
      </div>
      {retrying && <p role="alert">Связь с панелью потеряна. Переподключаемся…</p>}
      {!data && !retrying && <p>Получаем данные…</p>}
      {data && !s && (
        <div className="empty">
          <Server />
          <h3>Ждём первый сигнал</h3>
          <p>Установите Agent на сервере и введите одноразовый токен.</p>
        </div>
      )}
      {s && (
        <>
          {status !== 'online' && (
            <p className="warning">
              Последний замер · {new Date(s.measured_unix_ms).toLocaleString('ru')}
            </p>
          )}
          <div className="grid">
            <Metric
              label="Загрузка CPU"
              icon={<Cpu />}
              value={percent(s.cpu_percent)}
              progress={s.cpu_percent}
            />
            <Metric
              label="Память RAM"
              icon={<MemoryStick />}
              value={percent(ram)}
              progress={ram}
              note={
                ram != null
                  ? gib(s.ram_used_bytes!) + ' из ' + gib(s.ram_total_bytes!) + ' ГиБ'
                  : undefined
              }
            />
            <Metric label="Время работы ОС" icon={<Clock3 />} value={uptime(s.uptime_seconds)} />
            <Metric
              label="Последний сигнал"
              icon={<Activity />}
              value={new Date(data.received_at!).toLocaleTimeString('ru')}
              note={new Date(data.received_at!).toLocaleDateString('ru')}
            />
          </div>
          <h3>Компоненты</h3>
          <div className="versions">
            <span>
              Agent <b>v{s.agent_version}</b>
            </span>
            <span>
              Helper <b>{s.helper_version ? 'v' + s.helper_version : 'Нет связи'}</b>
            </span>
          </div>
        </>
      )}
      {!node.enrolled_at && !s && (
        <button className="secondary" onClick={() => action('token')}>
          <KeyRound />
          Выпустить новый токен
        </button>
      )}
      {node.token_active && !node.enrolled_at && !s && (
        <button onClick={() => action('revoke')}>Отозвать токен</button>
      )}
    </section>
  )
}

function Dashboard({ user, logout }: { user: User; logout: () => void }) {
  const [nodes, setNodes] = useState<NodeInfo[]>()
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 850px)').matches)
  const [selected, select] = useState('')
  const [query, search] = useState('')
  const [adding, add] = useState(false)
  const [enrollment, setToken] = useState<Enrollment>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  async function refresh() {
    try {
      setNodes(await api<NodeInfo[]>('/api/nodes'))
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }
  useEffect(() => {
    refresh()
    const media = matchMedia('(max-width: 850px)')
    const resized = () => setNarrow(media.matches)
    media.addEventListener('change', resized)
    const keyboard = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    document.addEventListener('keydown', keyboard)
    return () => {
      document.removeEventListener('keydown', keyboard)
      media.removeEventListener('change', resized)
    }
  }, [])
  const filtered = nodes?.filter((n) => n.name.toLowerCase().includes(query.toLowerCase()))
  const node = filtered?.find((n) => n.id === selected) || filtered?.[0]
  async function action(path: string, data: object = {}) {
    setError('')
    setBusy(true)
    try {
      const result = await api<Enrollment>(
        '/api/nodes' + (path ? '/' + node?.id + '/' + path : ''),
        data,
      )
      if (result.token) {
        setToken(result)
        select(result.id)
        search('')
      }
      add(false)
      await refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const create = (
    <button
      className="primary"
      onClick={() => {
        add(true)
        setError('')
      }}
    >
      <Plus />
      Добавить сервер
    </button>
  )
  return (
    <>
      <header>
        <Brand />
        <span className="project">
          <Database />
          {user.project}
        </span>
        <div className="account">
          <Theme />
          <span>{user.login}</span>
          <button
            className="icon"
            aria-label="Выйти"
            onClick={async () => {
              await api('/api/logout', {})
              logout()
            }}
          >
            <LogOut />
          </button>
        </div>
      </header>
      <main className={'dashboard ' + (selected && node ? 'selected' : '')}>
        <div className="heading title">
          <h1>
            Серверы <small>{nodes?.length}</small>
          </h1>
          {!!nodes?.length && create}
        </div>
        {error && !adding && (
          <p role="alert">
            {error} <button onClick={refresh}>Повторить</button>
          </p>
        )}
        {!nodes && !error && <p>Загружаем серверы…</p>}
        {nodes?.length === 0 && (
          <section className="empty start">
            <Landscape />
            <h2>Подключите первый сервер</h2>
            <p>Добавьте сервер, чтобы следить за его ресурсами и связью с агентом.</p>
            {create}
          </section>
        )}
        {!!nodes?.length && (
          <div className="workspace">
            <aside>
              <div className="search">
                <Search />
                <input
                  ref={input}
                  placeholder="Поиск серверов"
                  aria-label="Поиск серверов"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value)
                    select('')
                  }}
                />
              </div>
              {filtered?.map((n) => (
                <button
                  key={n.id}
                  className={'row ' + (n.id === node?.id ? 'active' : '')}
                  onClick={() => select(n.id)}
                >
                  <Server />
                  <span>
                    {n.name}
                    <small>{n.provider || n.country || 'Без провайдера'}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
              {!node && <p>Ничего не найдено</p>}
            </aside>
            {node && (!narrow || selected) && (
              <Details key={node.id} node={node} back={() => select('')} action={action} />
            )}
          </div>
        )}
      </main>
      {adding && (
        <Dialog close={() => add(false)}>
          <h2 id="modal-heading">Новый сервер</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              action('', Object.fromEntries(new FormData(e.currentTarget)))
            }}
          >
            <label>
              Название
              <input name="name" required maxLength={80} placeholder="Например, Berlin-01" />
            </label>
            <div className="pair">
              <label>
                Группа
                <input name="group_name" maxLength={100} />
              </label>
              <label>
                Страна
                <input name="country" maxLength={100} />
              </label>
            </div>
            <label>
              Провайдер
              <input name="provider" maxLength={100} />
            </label>
            <label>
              Цель TCP · необязательно
              <input name="tcp_target" maxLength={260} placeholder="example.org:443" />
            </label>
            <small>Адрес сохранится. TCP-проверки пока отключены.</small>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              Создать сервер
              <ArrowRight />
            </button>
          </form>
        </Dialog>
      )}
      {enrollment && (
        <Dialog
          close={() => {
            setToken(undefined)
            refresh()
          }}
        >
          <h2 id="modal-heading">Подключение сервера</h2>
          <p>В каталоге проверенного комплекта Agent на Linux выполните команду</p>
          <CopyValue value={'sudo bash install.sh ' + enrollment.endpoint} />
          <p>
            Введите токен по запросу установщика. Он доступен один раз до{' '}
            {new Date(enrollment.token_expires).toLocaleTimeString('ru')}.
          </p>
          <CopyValue value={enrollment.token} secret />
          <button
            className="primary"
            onClick={() => {
              setToken(undefined)
              refresh()
            }}
          >
            К серверу
            <ArrowRight />
          </button>
        </Dialog>
      )}
    </>
  )
}

function App() {
  const [user, setUser] = useState<User | null>()
  useEffect(() => {
    const expire = () => setUser(null)
    window.addEventListener('expired', expire)
    api<User>('/api/me').then(setUser).catch(expire)
    return () => window.removeEventListener('expired', expire)
  }, [])
  if (user === undefined) return <p>Загрузка…</p>
  return user ? <Dashboard user={user} logout={() => setUser(null)} /> : <Login done={setUser} />
}
createRoot(document.getElementById('root')!).render(<App />)
