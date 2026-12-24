import { useState, useEffect, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Activity, ArrowRight, Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { api } from './shared/api/client'
import { type User } from './entities/fleet/model'
import { Dashboard } from './app/Dashboard'
import './pages/incidents/incidents.css'
import './entities/availability/availability.css'
import './pages/notifications/notifications.css'
import './pages/servers/resources.css'
import './pages/servers/history.css'
import './features/tcp/tcp.css'
import './pages/servers/sparks.css'
import './features/updates/updates.css'
import '@fontsource-variable/manrope'
import './app/style.css'
import './app/dashboard.css'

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

function App() {
  const [user, setUser] = useState<User | null>()
  useEffect(() => {
    const expire = () => setUser(null)
    window.addEventListener('expired', expire)
    api<User>('/api/me').then(setUser).catch(expire)
    return () => window.removeEventListener('expired', expire)
  }, [])
  if (user === undefined) return <p>Загрузка…</p>
  return user ? (
    <Dashboard brand={<Brand />} theme={<Theme />} user={user} logout={() => setUser(null)} />
  ) : (
    <Login done={setUser} />
  )
}
createRoot(document.getElementById('root')!).render(<App />)
